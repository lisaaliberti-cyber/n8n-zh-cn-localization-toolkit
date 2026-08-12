import { readFile } from 'node:fs/promises';

const englishUrl = new URL('../src/locales/en.json', import.meta.url);
const chineseUrl = new URL('../src/locales/zh-CN.json', import.meta.url);
const glossaryUrl = new URL('../localization/glossary.zh-CN.json', import.meta.url);

const [english, chinese, glossary] = await Promise.all(
	[englishUrl, chineseUrl, glossaryUrl].map(async (url) => JSON.parse(await readFile(url, 'utf8'))),
);

function flatten(object, prefix = '', result = {}) {
	for (const [key, value] of Object.entries(object)) {
		const path = prefix ? `${prefix}.${key}` : key;

		if (value && typeof value === 'object' && !Array.isArray(value)) {
			flatten(value, path, result);
		} else {
			result[path] = value;
		}
	}

	return result;
}

function multiset(values) {
	const counts = {};
	for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
	return Object.fromEntries(Object.entries(counts).sort(([left], [right]) => left.localeCompare(right)));
}

function escapeRegex(value) {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function countOccurrences(text, value) {
	return text.split(value).length - 1;
}

function selectProtectedTokens(text, preserveTerms) {
	const preservePattern = new RegExp(
		`\\b(?:${preserveTerms.map((term) => escapeRegex(term)).join('|')})\\b`,
		'g',
	);
	const patterns = [
		/\{\{[^{}]+\}\}/g,
		/\{[^{}]+\}/g,
		/(?<=<code>)[^<]+(?=<\/code>)/g,
		/`[^`]+`/g,
		/https?:\/\/[^\s<>"']+/gi,
		/mailto:[^\s<>"']+/gi,
		/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
		/@:[A-Za-z0-9_.-]+/g,
		/\$(?:json|node|input|items?|workflow|execution|env|vars?)(?:\.[A-Za-z0-9_$.[\]'"-]+)*/g,
		/\bN8N_[A-Z0-9_]+\b/g,
		/\b[a-z]{2,3}-[A-Z]{2,4}\b/g,
		/\b(?:Ctrl|Control|Cmd|Command|Alt|Option|Shift|Meta)(?:\s*\+\s*(?:Ctrl|Control|Cmd|Command|Alt|Option|Shift|Meta|Enter|Escape|Esc|Tab|Space|Backspace|Delete|Arrow(?:Up|Down|Left|Right)|F\d{1,2}|[A-Z0-9]))+\b/gi,
		/\b[A-Za-z_$][A-Za-z0-9_$]*\(\)/g,
		preservePattern,
	];
	const spans = [];

	for (const pattern of patterns) {
		pattern.lastIndex = 0;
		for (const match of text.matchAll(pattern)) {
			spans.push({ start: match.index, end: match.index + match[0].length, value: match[0] });
		}
	}

	spans.sort((left, right) => left.start - right.start || right.end - left.end);
	const selected = [];

	for (const span of spans) {
		if (selected.some((item) => span.start < item.end && span.end > item.start)) continue;
		selected.push(span);
	}

	return selected;
}

function extractPlaceholders(text) {
	return [...text.matchAll(/\{\{[^{}]+\}\}|\{[^{}]+\}/g)].map((match) => match[0]);
}

function extractHtmlStructure(text) {
	return [...text.matchAll(/<\s*(\/?)\s*([A-Za-z][\w-]*)\b[^>]*>/g)].map(
		(match) => `${match[1] ? '/' : ''}${match[2].toLowerCase()}`,
	);
}

function extractUrls(text) {
	return [...text.matchAll(/https?:\/\/[^\s<>"']+/gi)].map((match) => match[0]);
}

if (!Array.isArray(glossary) || glossary.length < 50) {
	throw new Error(`The zh-CN glossary must contain at least 50 entries; found ${glossary.length}.`);
}

const invalidGlossaryEntries = glossary.filter(
	(entry) =>
		typeof entry?.source !== 'string' ||
		typeof entry?.target !== 'string' ||
		!['preserve', 'translate'].includes(entry?.policy),
);

if (invalidGlossaryEntries.length > 0) {
	throw new Error(`The zh-CN glossary contains ${invalidGlossaryEntries.length} invalid entries.`);
}

const preserveTerms = glossary
	.filter((entry) => entry.policy === 'preserve')
	.map((entry) => entry.source)
	.sort((left, right) => right.length - left.length);
const englishFlat = flatten(english);
const chineseFlat = flatten(chinese);
const englishKeys = Object.keys(englishFlat);
const chineseKeys = Object.keys(chineseFlat);
const missingKeys = englishKeys.filter((key) => !Object.hasOwn(chineseFlat, key));
const extraKeys = chineseKeys.filter((key) => !Object.hasOwn(englishFlat, key));
const issues = [];

for (const key of englishKeys) {
	if (!Object.hasOwn(chineseFlat, key)) continue;

	const source = String(englishFlat[key]);
	const translated = String(chineseFlat[key]);
	const checks = {
		placeholders: [multiset(extractPlaceholders(source)), multiset(extractPlaceholders(translated))],
		html: [extractHtmlStructure(source), extractHtmlStructure(translated)],
		urls: [multiset(extractUrls(source)), multiset(extractUrls(translated))],
	};
	const failedChecks = Object.entries(checks)
		.filter(([, [expected, actual]]) => JSON.stringify(expected) !== JSON.stringify(actual))
		.map(([name]) => name);
	const requiredTokens = multiset(selectProtectedTokens(source, preserveTerms).map((token) => token.value));
	const missingTokens = Object.entries(requiredTokens)
		.filter(([token, count]) => countOccurrences(translated, token) < count)
		.map(([token]) => token);

	if (missingTokens.length > 0) failedChecks.push('protectedTokens');
	if (/(?:xqz[a-z]+qxz|nzxq\d+qxz)/i.test(translated)) failedChecks.push('temporaryMarker');

	if (failedChecks.length > 0) {
		issues.push({ key, failedChecks, missingTokens });
	}
}

const translatedWithHan = Object.values(chineseFlat).filter(
	(value) => typeof value === 'string' && /[\u3400-\u9fff]/.test(value),
).length;
const identicalToEnglish = englishKeys.filter((key) => chineseFlat[key] === englishFlat[key]).length;
const hanCoverage = translatedWithHan / englishKeys.length;

console.log(
	JSON.stringify(
		{
			englishLeafKeys: englishKeys.length,
			chineseLeafKeys: chineseKeys.length,
			missingKeys: missingKeys.length,
			extraKeys: extraKeys.length,
			glossaryEntries: glossary.length,
			translatedWithHan,
			identicalToEnglish,
			hanCoverage: Number(hanCoverage.toFixed(4)),
			validationIssues: issues.length,
		},
		null,
		2,
	),
);

if (missingKeys.length || extraKeys.length || issues.length || hanCoverage < 0.95) {
	if (missingKeys.length) console.error('Missing keys:', missingKeys.slice(0, 50));
	if (extraKeys.length) console.error('Extra keys:', extraKeys.slice(0, 50));
	if (issues.length) console.error('Validation issues:', issues.slice(0, 50));
	throw new Error('zh-CN locale validation failed.');
}
