const Module = require('node:module');
const path = require('node:path');

const editorRoot = process.env.N8N_ZH_EDITOR_UI_ROOT;

if (!editorRoot) {
	throw new Error('N8N_ZH_EDITOR_UI_ROOT is required');
}

const editorEntry = path.join(editorRoot, 'index.js');
const originalResolveFilename = Module._resolveFilename;

Module._resolveFilename = function resolveFilename(request, parent, isMain, options) {
	if (request === 'n8n-editor-ui') return editorEntry;
	return originalResolveFilename.call(this, request, parent, isMain, options);
};
