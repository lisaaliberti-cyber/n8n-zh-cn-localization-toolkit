import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const englishPath = path.resolve(
	process.argv[2] ?? path.join(scriptDir, '../../design-system/src/locale/lang/en.ts'),
);
const chinesePath = path.resolve(
	process.argv[3] ?? path.join(scriptDir, '../../design-system/src/locale/lang/zh-CN.ts'),
);

const english = (await import(`${pathToFileURL(englishPath).href}?v=${Date.now()}`)).default;
const chinese = (await import(`${pathToFileURL(chinesePath).href}?v=${Date.now()}`)).default;
const englishKeys = Object.keys(english).sort();
const chineseKeys = Object.keys(chinese).sort();
const missing = englishKeys.filter((key) => !(key in chinese));
const extra = chineseKeys.filter((key) => !(key in english));
const typeMismatches = englishKeys.filter(
	(key) => key in chinese && typeof english[key] !== typeof chinese[key],
);

const placeholderIssues = [];
const placeholders = (value) => [...String(value).matchAll(/\{[^{}]+\}/g)].map((match) => match[0]).sort();
for (const key of englishKeys) {
	if (typeof english[key] !== 'string' || typeof chinese[key] !== 'string') continue;
	if (JSON.stringify(placeholders(english[key])) !== JSON.stringify(placeholders(chinese[key]))) {
		placeholderIssues.push(key);
	}
}

const issues = [...missing, ...extra, ...typeMismatches, ...placeholderIssues];
console.log(JSON.stringify({
	englishKeys: englishKeys.length,
	chineseKeys: chineseKeys.length,
	missing: missing.length,
	extra: extra.length,
	typeMismatches: typeMismatches.length,
	placeholderIssues: placeholderIssues.length,
	issues: issues.length,
}, null, 2));
if (issues.length) process.exit(1);
