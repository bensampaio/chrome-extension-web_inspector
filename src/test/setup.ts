import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// Minimal stub of the chrome.* APIs the extension uses. Tests can override any method with
// vi.mocked(chrome.x.y).mockReturnValue(...) and inspect calls the same way. mockReset (in
// vitest.config.ts) restores these default implementations and clears calls before each test.
const createEvent = () => ({
	addListener: vi.fn(),
	removeListener: vi.fn(),
	hasListener: vi.fn(() => false),
});

const createChromeStub = () => ({
	action: {
		onClicked: createEvent(),
		setIcon: vi.fn(() => Promise.resolve()),
		setTitle: vi.fn(() => Promise.resolve()),
	},
	i18n: {
		// Return the message name so tests can assert on it without the locale files
		getMessage: vi.fn((name: string) => name),
		getUILanguage: vi.fn(() => 'en'),
	},
	runtime: {
		getURL: vi.fn((path: string) => `chrome-extension://test/${path}`),
		onMessage: createEvent(),
		sendMessage: vi.fn(() => Promise.resolve()),
	},
	tabs: {
		onUpdated: createEvent(),
		sendMessage: vi.fn(() => Promise.resolve()),
	},
});

// Stubbed at the top level (not in beforeEach) because some modules register listeners on import
vi.stubGlobal('chrome', createChromeStub() as unknown as typeof chrome);

// The Data Box uses a closed shadow root, which queries can't reach. Open it in tests.
const attachShadow = Element.prototype.attachShadow;
Element.prototype.attachShadow = function (init: ShadowRootInit): ShadowRoot {
	return attachShadow.call(this, { ...init, mode: 'open' });
};

// happy-dom has no Popover API (used to show the Data Box in the top layer). These stand-ins only
// track whether the popover is open; there is no top layer or light dismiss.
if (!('showPopover' in HTMLElement.prototype)) {
	Object.assign(HTMLElement.prototype, {
		showPopover(this: HTMLElement) {
			this.dataset.popoverOpen = '';
		},
		hidePopover(this: HTMLElement) {
			delete this.dataset.popoverOpen;
		},
		togglePopover(this: HTMLElement, force?: boolean) {
			const open = force ?? this.dataset.popoverOpen === undefined;
			if (open) this.dataset.popoverOpen = '';
			else delete this.dataset.popoverOpen;
			return open;
		},
	});
}
