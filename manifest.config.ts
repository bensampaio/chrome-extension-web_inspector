import { defineManifest } from '@crxjs/vite-plugin';
import pkg from './package.json' with { type: 'json' };

export default defineManifest({
	manifest_version: 3,
	name: 'Web Inspector',
	short_name: 'WI',
	version: pkg.version,
	minimum_chrome_version: '140',

	default_locale: 'en',
	description: '__MSG_extensionDescription__',
	icons: {
		16: 'img/logo16.png',
		48: 'img/logo48.png',
		128: 'img/logo128.png',
	},

	background: {
		service_worker: 'src/background/index.ts',
	},

	action: {
		default_icon: 'img/icon_inactive.png',
		default_title: 'Click to activate or deactivate on current page.',
	},

	content_scripts: [
		{
			matches: ['http://*/*', 'https://*/*'],
			js: ['src/content/index.ts'],
		},
	],
});
