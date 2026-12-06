import { defineConfig } from 'vitest/config';

// Separate from vite.config.ts so the CRXJS plugin (manifest, HMR) isn't loaded for tests
export default defineConfig({
	test: {
		environment: 'happy-dom',
		include: ['src/**/*.test.ts'],
		setupFiles: ['src/test/setup.ts'],
		passWithNoTests: true,
		mockReset: true,
		coverage: {
			provider: 'v8',
			include: ['src/**'],
			exclude: ['src/test/**', 'src/**/*.test.ts'],
		},
	},
});
