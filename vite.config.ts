import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { crx, type CrxPlugin } from '@crxjs/vite-plugin';
import manifest from './manifest.config';

// The background imports the content script with `?script&iife` and injects it with
// chrome.scripting.executeScript, which doesn't need web_accessible_resources. CRXJS still lists it
// there (for every http(s) page, letting any site detect the extension) and also emits an unused ESM
// copy of it next to the IIFE, so both are removed.
const injectedContentScript = (): CrxPlugin => ({
	name: 'injected-content-script',
	apply: 'build',
	enforce: 'post',
	renderCrxManifest(manifest, bundle) {
		const entry = resolve(import.meta.dirname, 'src/content/index.ts');

		for (const [fileName, output] of Object.entries(bundle)) {
			if (output.type === 'chunk' && output.isEntry && output.facadeModuleId === entry) {
				delete bundle[fileName];
			}
		}

		delete manifest.web_accessible_resources;

		return manifest;
	},
});

export default defineConfig({
	plugins: [crx({ manifest }), injectedContentScript()],
	// Match minimum_chrome_version so modern syntax ships as-is
	build: { target: 'chrome140' },
});
