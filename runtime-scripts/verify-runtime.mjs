import { createHash } from 'node:crypto';
import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '..'));
const dist = path.join(root, 'editor-ui', 'dist');
const manifest = JSON.parse(await readFile(path.join(root, 'editor-ui', 'localization-manifest.json'), 'utf8'));
const bundlePath = path.join(dist, manifest.bundle);
const bundle = await readFile(bundlePath, 'utf8');
const hash = createHash('sha256').update(bundle).digest('hex');

if (hash !== manifest.patchedBundleSha256) throw new Error('Patched bundle hash does not match the manifest');
if (!bundle.includes('locale: "zh-CN"')) throw new Error('zh-CN is not configured as the runtime locale');
if (!bundle.includes('fallbackLocale: "en"')) throw new Error('English fallback is not configured');
if (!bundle.includes('var zh_CN_default = {')) throw new Error('Injected zh-CN object was not found');

if (manifest.designSystemBundle) {
	const designBundle = await readFile(path.join(dist, manifest.designSystemBundle), 'utf8');
	const designHash = createHash('sha256').update(designBundle).digest('hex');
	if (designHash !== manifest.designSystemPatchedSha256) {
		throw new Error('Patched design-system bundle hash does not match the manifest');
	}
	if (!designBundle.includes('"previewTag.preview": "预览版"')) {
		throw new Error('The localized Preview badge was not found');
	}
	if (!designBundle.includes('"nodeCreatorNode.new": "新功能"')) {
		throw new Error('The localized New badge was not found');
	}
}

if (manifest.menuItemBundle) {
	const menuBundle = await readFile(path.join(dist, manifest.menuItemBundle), 'utf8');
	const menuHash = createHash('sha256').update(menuBundle).digest('hex');
	if (menuHash !== manifest.menuItemPatchedSha256) {
		throw new Error('Patched menu-item bundle hash does not match the manifest');
	}
	if (!/!__props\.compact && __props\.item\.new[\s\S]{0,300}?text:\s*"\u65b0\u529f\u80fd"/.test(menuBundle)) {
		throw new Error('The localized hard-coded New menu badge was not found');
	}
	if (/!__props\.compact && __props\.item\.new[\s\S]{0,300}?text:\s*"New"/.test(menuBundle)) {
		throw new Error('The hard-coded English New menu badge is still present');
	}
}

const indexHtml = await readFile(path.join(dist, 'index.html'), 'utf8');
if (!indexHtml.includes('<html lang="zh-CN">')) throw new Error('The HTML document language is not zh-CN');
const assetReferences = [...indexHtml.matchAll(/(?:src|href)="([^"]+)"/g)]
	.map((match) => match[1])
	.filter((value) => value.includes('/assets/'));
for (const reference of assetReferences) {
	const relative = reference.slice(reference.indexOf('/assets/') + 1);
	await access(path.join(dist, relative));
}

let files = 0;
async function countFiles(directory) {
	for (const entry of await readdir(directory, { withFileTypes: true })) {
		if (entry.isDirectory()) await countFiles(path.join(directory, entry.name));
		else files += 1;
	}
}
await countFiles(dist);

console.log(JSON.stringify({
	ok: true,
	files,
	leafKeys: manifest.leafKeys,
	bundle: manifest.bundle,
	defaultLocale: manifest.defaultLocale,
	fallbackLocale: manifest.fallbackLocale,
	indexAssetReferences: assetReferences.length,
	designSystemKeys: manifest.designSystemTotalKeys,
	menuItemNewBadge: manifest.menuItemNewBadge,
}, null, 2));
