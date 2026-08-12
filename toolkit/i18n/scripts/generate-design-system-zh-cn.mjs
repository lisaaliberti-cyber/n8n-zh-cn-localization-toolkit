import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const mappingPath = path.resolve(
	process.argv[2] ?? path.join(scriptDir, '../localization/design-system.zh-CN.json'),
);
const outputPath = path.resolve(
	process.argv[3] ?? path.join(scriptDir, '../../design-system/src/locale/lang/zh-CN.ts'),
);
const mapping = JSON.parse(await readFile(mappingPath, 'utf8'));

const entries = Object.entries(mapping)
	.sort(([left], [right]) => left.localeCompare(right))
	.map(([key, value]) => `\t${JSON.stringify(key)}: ${JSON.stringify(value)},`)
	.join('\n');

const source = `/* eslint-disable @typescript-eslint/naming-convention */
import type { N8nLocale } from '@n8n/design-system/types';

export default {
${entries}
\t'formInput.validator.oneNumbersRequired': (config: { minimum: number }) =>
\t\t\`必须至少包含 \${config.minimum} 个数字\`,
\t'formInput.validator.uppercaseCharsRequired': (config: { minimum: number }) =>
\t\t\`必须至少包含 \${config.minimum} 个大写字母\`,
\t'tags.showMore': (count: number) => \`+\${count} 个\`,
\t'assistantChat.placeholder.1': () => '我可以回答大多数关于在 n8n 中构建工作流的问题。',
} as N8nLocale;
`;

await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, source, 'utf8');
console.log(`Generated ${Object.keys(mapping).length + 4} design-system locale entries at ${outputPath}`);
