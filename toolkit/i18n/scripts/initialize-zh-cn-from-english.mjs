import { copyFile, readFile } from 'node:fs/promises';

const force = process.argv.includes('--force');
const englishUrl = new URL('../src/locales/en.json', import.meta.url);
const chineseUrl = new URL('../src/locales/zh-CN.json', import.meta.url);

await readFile(englishUrl, 'utf8');

if (!force) {
	try {
		await readFile(chineseUrl, 'utf8');
		throw new Error('zh-CN.json already exists. Pass --force only if replacing it is intentional.');
	} catch (error) {
		if (error?.code !== 'ENOENT') throw error;
	}
}

await copyFile(englishUrl, chineseUrl);
console.log('Initialized zh-CN.json from the official English locale. Translate it before release.');
