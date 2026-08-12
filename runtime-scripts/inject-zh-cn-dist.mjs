import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const args = new Map();
for (let index = 2; index < process.argv.length; index += 2) {
	args.set(process.argv[index], process.argv[index + 1]);
}

const distDir = path.resolve(args.get('--dist') ?? 'editor-ui/dist');
const localePath = path.resolve(args.get('--locale') ?? 'zh-CN.json');
const englishPath = args.has('--english') ? path.resolve(args.get('--english')) : null;
const designLocalePath = args.has('--design-locale')
	? path.resolve(args.get('--design-locale'))
	: null;
const regionStart = '//#region ../@n8n/i18n/src/locales/zh-CN.json';
const regionEnd = '//#endregion';

const sha256 = (value) => createHash('sha256').update(value).digest('hex');

function flatten(value, prefix = '', output = new Map()) {
	for (const [key, child] of Object.entries(value)) {
		const fullKey = prefix ? `${prefix}.${key}` : key;
		if (child && typeof child === 'object' && !Array.isArray(child)) flatten(child, fullKey, output);
		else output.set(fullKey, child);
	}
	return output;
}

async function findLocaleBundles(directory) {
	const matches = [];
	for (const entry of await readdir(directory, { withFileTypes: true })) {
		const entryPath = path.join(directory, entry.name);
		if (entry.isDirectory()) matches.push(...(await findLocaleBundles(entryPath)));
		else if (entry.name.endsWith('.js')) {
			const source = await readFile(entryPath, 'utf8');
			if (source.includes(regionStart)) matches.push({ entryPath, source });
		}
	}
	return matches;
}

const localeSource = await readFile(localePath, 'utf8');
const locale = JSON.parse(localeSource);
const localeLeaves = flatten(locale);

if (englishPath) {
	const english = JSON.parse(await readFile(englishPath, 'utf8'));
	const englishLeaves = flatten(english);
	const missing = [...englishLeaves.keys()].filter((key) => !localeLeaves.has(key));
	const extra = [...localeLeaves.keys()].filter((key) => !englishLeaves.has(key));
	if (missing.length || extra.length) {
		throw new Error(`Locale key mismatch: ${missing.length} missing, ${extra.length} extra`);
	}
}

const bundles = await findLocaleBundles(path.join(distDir, 'assets'));
if (bundles.length !== 1) throw new Error(`Expected one zh-CN bundle, found ${bundles.length}`);

const { entryPath, source } = bundles[0];
const startIndex = source.indexOf(regionStart);
const endIndex = source.indexOf(regionEnd, startIndex);
if (endIndex < 0) throw new Error('Could not find the end of the zh-CN bundle region');

const escapedJson = JSON.stringify(locale).replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
const replacement = `${regionStart}\nvar zh_CN_default = ${escapedJson};\n`;
const patched = source.slice(0, startIndex) + replacement + source.slice(endIndex);

if (!patched.includes('fallbackLocale: "en"')) throw new Error('English fallback is not present in the bundle');
if (!patched.includes('locale: "zh-CN"')) throw new Error('zh-CN is not the bundle default locale');

const backupPath = `${entryPath}.upstream`;
let upstreamSource = source;
try {
	upstreamSource = await readFile(backupPath, 'utf8');
} catch {
	await copyFile(entryPath, backupPath);
}
await writeFile(entryPath, patched, 'utf8');

const indexPath = path.join(distDir, 'index.html');
const indexHtml = await readFile(indexPath, 'utf8');
await writeFile(indexPath, indexHtml.replace('<html lang="en">', '<html lang="zh-CN">'), 'utf8');

const manifest = {
	version: 1,
	createdAt: new Date().toISOString(),
	distDir,
	bundle: path.relative(distDir, entryPath).replaceAll('\\', '/'),
	upstreamBundleSha256: sha256(upstreamSource),
	patchedBundleSha256: sha256(patched),
	localeSha256: sha256(localeSource),
	leafKeys: localeLeaves.size,
	defaultLocale: 'zh-CN',
	fallbackLocale: 'en',
	documentLanguage: 'zh-CN',
};

if (designLocalePath) {
	const designLocaleSource = await readFile(designLocalePath, 'utf8');
	const designLocale = JSON.parse(designLocaleSource);
	const designBundles = [];
	for (const entry of await readdir(path.join(distDir, 'assets'), { withFileTypes: true })) {
		if (!entry.isFile() || !entry.name.endsWith('.js')) continue;
		const candidatePath = path.join(distDir, 'assets', entry.name);
		const candidateSource = await readFile(candidatePath, 'utf8');
		if (candidateSource.includes('//#region ../@n8n/design-system/src/locale/lang/en.ts')) {
			designBundles.push({ candidatePath, candidateSource });
		}
	}
	if (designBundles.length !== 1) {
		throw new Error(`Expected one design-system language bundle, found ${designBundles.length}`);
	}

	const { candidatePath, candidateSource } = designBundles[0];
	const designBackupPath = `${candidatePath}.upstream`;
	let designUpstreamSource = candidateSource;
	try {
		designUpstreamSource = await readFile(designBackupPath, 'utf8');
	} catch {
		await copyFile(candidatePath, designBackupPath);
	}

	let designPatched = designUpstreamSource;
	for (const [key, value] of Object.entries(designLocale)) {
		const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		const pattern = new RegExp(`("${escapedKey}"\\s*:\\s*)"(?:\\\\.|[^"\\\\])*"`);
		if (!pattern.test(designPatched)) throw new Error(`Design-system key was not found: ${key}`);
		designPatched = designPatched.replace(pattern, `$1${JSON.stringify(value)}`);
	}

	const functionReplacements = [
		[
			/"formInput\.validator\.oneNumbersRequired": \(config\) => \{\s*return `Must have at least \$\{config\.minimum\} number\$\{config\.minimum > 1 \? "s" : ""\}`;\s*\}/,
			'"formInput.validator.oneNumbersRequired": (config) => `必须至少包含 ${config.minimum} 个数字`',
		],
		[
			/"formInput\.validator\.uppercaseCharsRequired": \(config\) => `Must have at least \$\{config\.minimum\} uppercase character\$\{config\.minimum > 1 \? "s" : ""\}`/,
			'"formInput.validator.uppercaseCharsRequired": (config) => `必须至少包含 ${config.minimum} 个大写字母`',
		],
		[/"tags\.showMore": \(count\) => `\+\$\{count\} more`/, '"tags.showMore": (count) => `+${count} 个`'],
		[
			/"assistantChat\.placeholder\.1": \(\) => "I can answer most questions about building workflows in n8n\."/,
			'"assistantChat.placeholder.1": () => "我可以回答大多数关于在 n8n 中构建工作流的问题。"',
		],
	];
	for (const [pattern, replacementValue] of functionReplacements) {
		if (!pattern.test(designPatched)) throw new Error(`Design-system function pattern was not found: ${pattern}`);
		designPatched = designPatched.replace(pattern, replacementValue);
	}

	await writeFile(candidatePath, designPatched, 'utf8');
	Object.assign(manifest, {
		designSystemBundle: path.relative(distDir, candidatePath).replaceAll('\\', '/'),
		designSystemUpstreamSha256: sha256(designUpstreamSource),
		designSystemPatchedSha256: sha256(designPatched),
		designSystemLocaleSha256: sha256(designLocaleSource),
		designSystemStaticKeys: Object.keys(designLocale).length,
		designSystemTotalKeys: Object.keys(designLocale).length + functionReplacements.length,
	});
}

const menuBundles = [];
for (const entry of await readdir(path.join(distDir, 'assets'), { withFileTypes: true })) {
	if (!entry.isFile() || !entry.name.endsWith('.js')) continue;
	const candidatePath = path.join(distDir, 'assets', entry.name);
	const candidateSource = await readFile(candidatePath, 'utf8');
	if (candidateSource.includes('!__props.compact && __props.item.new')) {
		menuBundles.push({ candidatePath, candidateSource });
	}
}
if (menuBundles.length !== 1) {
	throw new Error(`Expected one menu-item bundle, found ${menuBundles.length}`);
}

const { candidatePath: menuPath, candidateSource: menuSource } = menuBundles[0];
const menuBackupPath = `${menuPath}.upstream`;
let menuUpstreamSource = menuSource;
try {
	menuUpstreamSource = await readFile(menuBackupPath, 'utf8');
} catch {
	await copyFile(menuPath, menuBackupPath);
}
const menuContext = /(!__props\.compact && __props\.item\.new[\s\S]{0,300}?text:\s*)"New"/;
if (!menuContext.test(menuUpstreamSource)) {
	throw new Error('The hard-coded New menu badge was not found');
}
const menuPatched = menuUpstreamSource.replace(menuContext, `$1"\u65b0\u529f\u80fd"`);
await writeFile(menuPath, menuPatched, 'utf8');
Object.assign(manifest, {
	menuItemBundle: path.relative(distDir, menuPath).replaceAll('\\', '/'),
	menuItemUpstreamSha256: sha256(menuUpstreamSource),
	menuItemPatchedSha256: sha256(menuPatched),
	menuItemNewBadge: 'zh-CN',
});

await mkdir(path.join(distDir, '..'), { recursive: true });
await writeFile(path.join(distDir, '..', 'localization-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify(manifest, null, 2));
