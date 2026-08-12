import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const args = new Map();
for (let index = 2; index < process.argv.length; index += 2) {
	args.set(process.argv[index], process.argv[index + 1]);
}

const targetArgument = args.get('--target');
if (!targetArgument) throw new Error('Usage: --target <MenuItem.vue> [--source <MenuItem.vue>]');

const target = path.resolve(targetArgument);
const source = path.resolve(args.get('--source') ?? targetArgument);
let content = await readFile(source, 'utf8');

if (!content.includes("import { useI18n } from '../../composables/useI18n';")) {
	content = content.replace(
		"import type { IMenuItem } from '@n8n/design-system/types';\n",
		"import type { IMenuItem } from '@n8n/design-system/types';\n\nimport { useI18n } from '../../composables/useI18n';",
	);
}
if (!content.includes('const { t } = useI18n();')) {
	content = content.replace(
		"import PreviewTag from '../PreviewTag/PreviewTag.vue';\n",
		"import PreviewTag from '../PreviewTag/PreviewTag.vue';\n\nconst { t } = useI18n();\n",
	);
}
content = content.replace('text="New"', ':text="t(\'nodeCreatorNode.new\')"');

const required = [
	"import { useI18n } from '../../composables/useI18n';",
	'const { t } = useI18n();',
	':text="t(\'nodeCreatorNode.new\')"',
];
for (const marker of required) {
	if (!content.includes(marker)) throw new Error(`Patch marker was not created: ${marker}`);
}
if (content.includes('text="New"')) throw new Error('Hard-coded New badge is still present');

await mkdir(path.dirname(target), { recursive: true });
await writeFile(target, content, 'utf8');
console.log(`Patched ${target}`);
