import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises } from '../test/helpers';
import { hideBox, isBoxOpen, repositionBox } from './box';
import { startTracking, stopTracking } from './elements';
import { clearColorCache } from './functions/contrast';
import { toggleInspector } from './inspector';

vi.mock('./box', () => ({ hideBox: vi.fn(), isBoxOpen: vi.fn(), repositionBox: vi.fn() }));
vi.mock('./elements', () => ({ startTracking: vi.fn(), stopTracking: vi.fn() }));
vi.mock('./functions/contrast', () => ({ clearColorCache: vi.fn() }));

// The signal the inspector passed to startTracking when it last turned on
const trackingSignal = (): AbortSignal => {
	const signal = vi.mocked(startTracking).mock.lastCall?.[0];

	if (!signal) {
		throw new Error('startTracking was not called');
	}

	return signal;
};

const pressKey = (key: string): void => {
	window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
};

beforeEach(() => {
	vi.mocked(isBoxOpen).mockReturnValue(false);
});

afterEach(() => {
	// Always end inactive
	if (toggleInspector()) toggleInspector();
});

describe('toggleInspector', () => {
	it('returns true and starts tracking with a live signal when turned on', () => {
		const active = toggleInspector();

		expect(active).toBe(true);
		expect(startTracking).toHaveBeenCalledOnce();
		expect(trackingSignal().aborted).toBe(false);
	});

	it('returns false and cleans up once when turned off', () => {
		toggleInspector();

		const active = toggleInspector();

		expect(active).toBe(false);
		expect(trackingSignal().aborted).toBe(true);
		expect(stopTracking).toHaveBeenCalledOnce();
		expect(hideBox).toHaveBeenCalledOnce();
		expect(clearColorCache).toHaveBeenCalledOnce();
	});
});

describe('while active', () => {
	beforeEach(() => {
		toggleInspector();
	});

	it('hides the box when the document is clicked', () => {
		document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));

		expect(hideBox).toHaveBeenCalledOnce();
	});

	it.for([{ type: 'resize' }, { type: 'scroll' }])(
		'repositions the box when the window fires $type',
		({ type }) => {
			window.dispatchEvent(new Event(type));

			expect(repositionBox).toHaveBeenCalledOnce();
		},
	);

	it('ignores keys other than Escape', () => {
		pressKey('a');

		expect(hideBox).not.toHaveBeenCalled();
		expect(chrome.runtime.sendMessage).not.toHaveBeenCalled();
		expect(trackingSignal().aborted).toBe(false);
	});
});

describe('after turning off', () => {
	it('ignores clicks, resizes, scrolls and keys', () => {
		toggleInspector();
		toggleInspector();
		vi.mocked(hideBox).mockClear();

		document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		window.dispatchEvent(new Event('resize'));
		window.dispatchEvent(new Event('scroll'));
		pressKey('Escape');
		window.dispatchEvent(new Event('pagehide'));

		expect(hideBox).not.toHaveBeenCalled();
		expect(repositionBox).not.toHaveBeenCalled();
		expect(isBoxOpen).not.toHaveBeenCalled();
		expect(chrome.runtime.sendMessage).not.toHaveBeenCalled();
		expect(startTracking).toHaveBeenCalledOnce();
	});
});

describe('Escape', () => {
	it('hides the box and stays active when the box is open', () => {
		toggleInspector();
		vi.mocked(isBoxOpen).mockReturnValue(true);

		pressKey('Escape');

		expect(hideBox).toHaveBeenCalledOnce();
		expect(trackingSignal().aborted).toBe(false);
		expect(chrome.runtime.sendMessage).not.toHaveBeenCalled();
	});

	it('deactivates and reports the status when the box is closed', () => {
		toggleInspector();

		pressKey('Escape');

		expect(trackingSignal().aborted).toBe(true);
		expect(stopTracking).toHaveBeenCalledOnce();
		expect(chrome.runtime.sendMessage).toHaveBeenCalledExactlyOnceWith({
			action: 'statusChanged',
			active: false,
		});
	});
});

describe('pagehide', () => {
	it('deactivates and reports the status when the page goes away', () => {
		toggleInspector();

		window.dispatchEvent(new Event('pagehide'));

		expect(trackingSignal().aborted).toBe(true);
		expect(stopTracking).toHaveBeenCalledOnce();
		expect(chrome.runtime.sendMessage).toHaveBeenCalledExactlyOnceWith({
			action: 'statusChanged',
			active: false,
		});
	});
});

describe('status message failures', () => {
	it('still deactivates when sendMessage throws synchronously', () => {
		vi.mocked(chrome.runtime.sendMessage).mockImplementation(() => {
			throw new Error('Extension context invalidated.');
		});
		toggleInspector();

		window.dispatchEvent(new Event('pagehide'));

		expect(chrome.runtime.sendMessage).toHaveBeenCalledOnce();
		expect(trackingSignal().aborted).toBe(true);
		expect(stopTracking).toHaveBeenCalledOnce();
	});

	it('swallows the rejection when sendMessage rejects', async () => {
		vi.mocked(chrome.runtime.sendMessage).mockRejectedValue(new Error('No receiver'));
		toggleInspector();

		pressKey('Escape');
		// An unhandled rejection would fail the run
		await flushPromises();

		expect(chrome.runtime.sendMessage).toHaveBeenCalledOnce();
		expect(trackingSignal().aborted).toBe(true);
	});
});
