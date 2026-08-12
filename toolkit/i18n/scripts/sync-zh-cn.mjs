import { readFile, writeFile } from 'node:fs/promises';

const englishUrl = new URL('../src/locales/en.json', import.meta.url);
const chineseUrl = new URL('../src/locales/zh-CN.json', import.meta.url);
const missingUrl = new URL('../localization/missing-zh-CN.json', import.meta.url);

const english = JSON.parse(await readFile(englishUrl, 'utf8'));
const currentChinese = JSON.parse(await readFile(chineseUrl, 'utf8'));
const missing = {};

function syncTree(englishNode, chineseNode, prefix = '') {
	const result = {};

	for (const [key, value] of Object.entries(englishNode)) {
		const path = prefix ? `${prefix}.${key}` : key;

		if (value && typeof value === 'object' && !Array.isArray(value)) {
			const chineseChild =
				chineseNode?.[key] && typeof chineseNode[key] === 'object' ? chineseNode[key] : {};
			result[key] = syncTree(value, chineseChild, path);
			continue;
		}

		if (Object.hasOwn(chineseNode ?? {}, key)) {
			result[key] = chineseNode[key];
		} else {
			result[key] = value;
			missing[path] = value;
		}
	}

	return result;
}

const syncedChinese = syncTree(english, currentChinese);

await writeFile(chineseUrl, `${JSON.stringify(syncedChinese, null, '\t')}\n`, 'utf8');
await writeFile(missingUrl, `${JSON.stringify(missing, null, '\t')}\n`, 'utf8');

console.log(`Synchronized zh-CN with en.json. Missing translations: ${Object.keys(missing).length}`);
