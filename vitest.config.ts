import { defineConfig } from 'vitest/config';

// Separate from vite.config.ts so the CRXJS plugin (manifest, HMR) isn't loaded for tests
export default defineConfig({
	test: {
		environment: 'happy-dom',
		include: ['src/**/*.test.ts'],
		setupFiles: ['src/test/setup.ts'],
		passWithNoTests: true,
		// Before each test: clear calls, reset vi.fn() to their initial implementation and restore
		// vi.spyOn() spies. The chrome stub's vi.fn(impl) keep their implementation.
		mockReset: true,
		restoreMocks: true,
		coverage: {
			provider: 'v8',
			include: ['src/**/*.ts'],
			// Type-only modules have no runtime code
			exclude: [
				'src/test/**',
				'src/**/*.test.ts',
				'src/content/types.ts',
				'src/shared/messages.ts',
			],
			thresholds: { statements: 95, branches: 90, functions: 95, lines: 95 },
		},
	},
});
