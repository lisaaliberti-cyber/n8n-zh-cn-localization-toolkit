import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const manifestPath = path.join(root, 'release-manifest.json');
const check = process.argv.includes('--check');

async function collect(directory, output = []) {
	for (const entry of await readdir(directory, { withFileTypes: true })) {
		if (entry.name === '.git') continue;
		const absolute = path.join(directory, entry.name);
		if (entry.isDirectory()) await collect(absolute, output);
		else if (absolute !== manifestPath) output.push(absolute);
	}
	return output;
}

const files = (await collect(root)).sort();
const entries = [];
for (const file of files) {
	const content = await readFile(file);
	entries.push({
		path: path.relative(root, file).replaceAll('\\', '/'),
		bytes: content.length,
		sha256: createHash('sha256').update(content).digest('hex'),
	});
}

const generated = {
	format: 1,
	n8nVersion: '2.33.7',
	n8nCommit: 'e21f9f128224321cdc85f4239c1a10be3e5532e0',
	files: entries,
};

if (check) {
	const existing = JSON.parse(await readFile(manifestPath, 'utf8'));
	if (JSON.stringify(existing) !== JSON.stringify(generated)) {
		throw new Error('release-manifest.json is out of date; regenerate it before publishing.');
	}
	console.log(`Manifest check passed: ${entries.length} files.`);
} else {
	await writeFile(manifestPath, `${JSON.stringify(generated, null, 2)}\n`, 'utf8');
	console.log(`Wrote release-manifest.json for ${entries.length} files.`);
}
