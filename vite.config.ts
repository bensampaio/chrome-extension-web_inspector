import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.config';

export default defineConfig({
	plugins: [crx({ manifest })],
	// Match minimum_chrome_version so modern syntax ships as-is
	build: { target: 'chrome140' },
});
