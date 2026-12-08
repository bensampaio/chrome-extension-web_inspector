import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./inspector', () => ({ toggleInspector: vi.fn() }));

type MessageListener = Parameters<typeof chrome.runtime.onMessage.addListener>[0];

const sender: chrome.runtime.MessageSender = {};

// Import a fresh copy of the content script, which registers its listener on import
const importContentScript = async () => {
	vi.resetModules();
	await import('./index');
	return import('./inspector');
};

// The listener the content script registered
const registeredListener = (): MessageListener => {
	const listener = vi.mocked(chrome.runtime.onMessage.addListener).mock.lastCall?.[0];

	if (!listener) {
		throw new Error('No listener registered');
	}

	return listener;
};

afterEach(() => {
	globalThis.webInspectorListener = undefined;
});

describe('registration', () => {
	it('registers the listener once and keeps it on the global when first imported', async () => {
		await importContentScript();

		expect(chrome.runtime.onMessage.addListener).toHaveBeenCalledOnce();
		expect(globalThis.webInspectorListener).toBe(registeredListener());
		expect(chrome.runtime.onMessage.hasListener).not.toHaveBeenCalled();
	});

	it('skips registering when the previous listener is still registered', async () => {
		const previous = vi.fn();
		globalThis.webInspectorListener = previous;
		vi.mocked(chrome.runtime.onMessage.hasListener).mockReturnValue(true);

		await importContentScript();

		expect(chrome.runtime.onMessage.hasListener).toHaveBeenCalledExactlyOnceWith(previous);
		expect(chrome.runtime.onMessage.addListener).not.toHaveBeenCalled();
		expect(globalThis.webInspectorListener).toBe(previous);
	});

	describe('when the previous listener is gone', () => {
		const previous = vi.fn();

		beforeEach(() => {
			globalThis.webInspectorListener = previous;
		});

		it('registers again and replaces the global when hasListener returns false', async () => {
			vi.mocked(chrome.runtime.onMessage.hasListener).mockReturnValue(false);

			await importContentScript();

			expect(chrome.runtime.onMessage.addListener).toHaveBeenCalledOnce();
			expect(registeredListener()).not.toBe(previous);
			expect(globalThis.webInspectorListener).toBe(registeredListener());
		});

		it('registers again and replaces the global when hasListener throws', async () => {
			vi.mocked(chrome.runtime.onMessage.hasListener).mockImplementation(() => {
				throw new Error('Extension context invalidated.');
			});

			await importContentScript();

			expect(chrome.runtime.onMessage.addListener).toHaveBeenCalledOnce();
			expect(registeredListener()).not.toBe(previous);
			expect(globalThis.webInspectorListener).toBe(registeredListener());
		});
	});
});

describe('message listener', () => {
	it.for([{ active: true }, { active: false }])(
		'responds with active $active when asked to toggle',
		async ({ active }) => {
			const { toggleInspector } = await importContentScript();
			vi.mocked(toggleInspector).mockReturnValue(active);
			const sendResponse = vi.fn();

			registeredListener()({ action: 'toggleStatus' }, sender, sendResponse);

			expect(toggleInspector).toHaveBeenCalledOnce();
			expect(sendResponse).toHaveBeenCalledExactlyOnceWith({ active });
		},
	);

	it.for([{ request: { action: 'statusChanged', active: true } }, { request: undefined }])(
		'neither toggles nor responds when the request is $request',
		async ({ request }) => {
			const { toggleInspector } = await importContentScript();
			const sendResponse = vi.fn();

			registeredListener()(request, sender, sendResponse);

			expect(toggleInspector).not.toHaveBeenCalled();
			expect(sendResponse).not.toHaveBeenCalled();
		},
	);
});
