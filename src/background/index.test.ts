import { describe, expect, it, vi } from 'vitest';

vi.mock('./handlers', () => ({ handleActionClick: vi.fn(), handleMessage: vi.fn() }));

// Import a fresh copy of the service worker, which registers its listeners on import
const importServiceWorker = async () => {
	vi.resetModules();
	await import('./index');
	return import('./handlers');
};

describe('service worker', () => {
	it('registers the action click handler once when loaded', async () => {
		const { handleActionClick } = await importServiceWorker();

		expect(chrome.action.onClicked.addListener).toHaveBeenCalledExactlyOnceWith(handleActionClick);
	});

	it('registers the message handler once when loaded', async () => {
		const { handleMessage } = await importServiceWorker();

		expect(chrome.runtime.onMessage.addListener).toHaveBeenCalledExactlyOnceWith(handleMessage);
	});

	it('does not watch tab updates when loaded', async () => {
		await importServiceWorker();

		expect(chrome.tabs.onUpdated.addListener).not.toHaveBeenCalled();
	});
});
