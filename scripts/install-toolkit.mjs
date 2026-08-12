import { execFileSync } from 'node:child_process';
import { access, copyFile, cp, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const expectedCommit = 'e21f9f128224321cdc85f4239c1a10be3e5532e0';
const args = new Map();
for (let index = 2; index < process.argv.length; index += 2) {
	args.set(process.argv[index], process.argv[index + 1]);
}

const sourceArgument = args.get('--source');
if (!sourceArgument) throw new Error('Usage: node scripts/install-toolkit.mjs --source <official-n8n-source>');

const sourceRoot = path.resolve(sourceArgument);
const releaseRoot = path.resolve(import.meta.dirname, '..');
await access(path.join(sourceRoot, 'package.json'));
await access(path.join(sourceRoot, 'packages/frontend/@n8n/i18n/src/locales/en.json'));

const commit = execFileSync('git', ['-C', sourceRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (commit !== expectedCommit) {
	throw new Error(`Expected official n8n commit ${expectedCommit}, found ${commit}`);
}

const i18nRoot = path.join(sourceRoot, 'packages/frontend/@n8n/i18n');
const designRoot = path.join(sourceRoot, 'packages/frontend/@n8n/design-system');
await mkdir(path.join(i18nRoot, 'localization'), { recursive: true });
await mkdir(path.join(i18nRoot, 'scripts'), { recursive: true });
await mkdir(path.join(designRoot, 'src/locale/lang'), { recursive: true });

await cp(path.join(releaseRoot, 'toolkit/i18n/localization'), path.join(i18nRoot, 'localization'), {
	recursive: true,
	force: true,
});
await cp(path.join(releaseRoot, 'toolkit/i18n/scripts'), path.join(i18nRoot, 'scripts'), {
	recursive: true,
	force: true,
});
await copyFile(
	path.join(releaseRoot, 'toolkit/design-system/zh-CN.ts'),
	path.join(designRoot, 'src/locale/lang/zh-CN.ts'),
);

const chineseLocale = path.join(i18nRoot, 'src/locales/zh-CN.json');
try {
	await access(chineseLocale);
} catch {
	await copyFile(path.join(i18nRoot, 'src/locales/en.json'), chineseLocale);
}

const indexSource = await readFile(path.join(i18nRoot, 'src/index.ts'), 'utf8');
const packageSource = await readFile(path.join(i18nRoot, 'package.json'), 'utf8');
const menuSource = await readFile(
	path.join(designRoot, 'src/components/N8nMenuItem/MenuItem.vue'),
	'utf8',
);
const markers = [
	indexSource.includes("'zh-CN': simplifiedChineseBaseText"),
	packageSource.includes('i18n:validate:zh-CN'),
	menuSource.includes("t('nodeCreatorNode.new')"),
];

if (markers.some(Boolean) && !markers.every(Boolean)) {
	throw new Error('The target source contains a partial zh-CN patch. Review it before continuing.');
}
if (!markers.every(Boolean)) {
	const patchPath = path.join(releaseRoot, 'patches/n8n-2.33.7-zh-cn-registration.patch');
	execFileSync('git', ['-C', sourceRoot, 'apply', '--check', patchPath], { stdio: 'inherit' });
	execFileSync('git', ['-C', sourceRoot, 'apply', patchPath], { stdio: 'inherit' });
}

console.log(`Installed the public zh-CN maintenance toolkit into ${sourceRoot}`);
console.log('The initialized main zh-CN locale still contains English fallback text and must be translated.');
