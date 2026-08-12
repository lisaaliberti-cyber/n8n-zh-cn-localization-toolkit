import { readFile, writeFile } from 'node:fs/promises';

const indexUrl = new URL('../src/index.ts', import.meta.url);
const packageUrl = new URL('../package.json', import.meta.url);

let indexSource = await readFile(indexUrl, 'utf8');

const englishImport = "import englishBaseText from './locales/en.json';";
const chineseImport = "import simplifiedChineseBaseText from './locales/zh-CN.json';";

if (!indexSource.includes(chineseImport)) {
	if (!indexSource.includes(englishImport)) {
		throw new Error('Unable to find the English locale import in src/index.ts');
	}

	indexSource = indexSource.replace(englishImport, `${englishImport}\n${chineseImport}`);
}

indexSource = indexSource.replace(
	'messages: { en: englishBaseText },',
	"messages: { en: englishBaseText, 'zh-CN': simplifiedChineseBaseText },",
);
indexSource = indexSource.replace(
	"i18nInstance.global.locale.value = locale as 'en';",
	"i18nInstance.global.locale.value = locale as 'en' | 'zh-CN';",
);

if (!indexSource.includes("'zh-CN': simplifiedChineseBaseText")) {
	throw new Error('Failed to register the Simplified Chinese locale');
}

await writeFile(indexUrl, indexSource, 'utf8');

const packageJson = JSON.parse(await readFile(packageUrl, 'utf8'));
packageJson.scripts = {
	...packageJson.scripts,
	'i18n:sync:zh-CN': 'node ./scripts/sync-zh-cn.mjs',
	'i18n:validate:zh-CN': 'node ./scripts/validate-zh-cn.mjs',
};

await writeFile(packageUrl, `${JSON.stringify(packageJson, null, 2)}\n`, 'utf8');

console.log('Registered zh-CN with English fallback and added localization scripts.');
