import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { darkModeQuery } from '../functions/background';
import { getMetadata } from '../metadata';
import {
	installFakeResizeObserver,
	mockComputedStyle,
	mockRect,
	stubViewport,
	type FakeResizeObserver,
} from '../../test/helpers';
import { BOX_CLASS } from './constants';
import { hideBox, isBoxOpen, repositionBox, showBox } from './index';
import { applyTheme } from './theme';

vi.mock('../metadata', () => ({ getMetadata: vi.fn() }));
vi.mock('./theme', () => ({ applyTheme: vi.fn() }));
vi.mock('../functions/background', () => ({
	darkModeQuery: Object.assign(new EventTarget(), { matches: false }),
}));

// Box metrics used throughout (box.css is empty in tests, so they're mocked):
// min-width 350, border 10, data area height 200, viewport 1024x768
const MIN_WIDTH = 350;
const BORDER = 10;
const DATA_HEIGHT = 200;

let resizeObservers: FakeResizeObserver[];
let offsetHeight: MockInstance<() => number>;
let target: HTMLParagraphElement;
let targetRect: MockInstance<() => DOMRect>;

// The host is the only child of <body> with a shadow root (its tag isn't exported)
const getHosts = (): HTMLElement[] =>
	[...document.body.children].filter(
		(element): element is HTMLElement => element instanceof HTMLElement && !!element.shadowRoot,
	);

const getHost = (): HTMLElement => {
	const [host] = getHosts();
	if (!host) throw new Error('No Data Box host');
	return host;
};

const getShadow = (): ShadowRoot => getHost().shadowRoot as ShadowRoot;

const query = <T extends HTMLElement = HTMLElement>(className: string): T =>
	getShadow().querySelector(`.${className}`) as T;

const getContentBox = (): HTMLDivElement => query<HTMLDivElement>(BOX_CLASS.CONTENT_BOX);

const getColorValue = (): HTMLElement =>
	getShadow()
		.querySelector(`.${BOX_CLASS.COLOR_SELECT}`)!
		.closest(`.${BOX_CLASS.FIELD_CONTENT}`)!
		.querySelector(`.${BOX_CLASS.FIELD_VALUE}`) as HTMLElement;

const selectFormat = (format: string): void => {
	const select = query<HTMLSelectElement>(BOX_CLASS.COLOR_SELECT);
	select.value = format;
	select.dispatchEvent(new Event('change', { bubbles: true }));
};

beforeEach(() => {
	vi.useFakeTimers();
	resizeObservers = installFakeResizeObserver();
	stubViewport(1024, 768);
	mockComputedStyle((element) =>
		element.classList.contains(BOX_CLASS.CONTENT_BOX)
			? { minWidth: `${MIN_WIDTH}px`, borderTopWidth: `${BORDER}px` }
			: undefined,
	);
	offsetHeight = vi
		.spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
		.mockReturnValue(DATA_HEIGHT);
	vi.mocked(getMetadata).mockReturnValue([
		{ id: 'color', label: 'Color', value: 'rgb(255, 0, 0)', kind: 'color' },
		{ id: 'tag', label: 'Tag', value: 'p', kind: 'text' },
	]);

	document.body.innerHTML = '<p id="target">Text</p>';
	target = document.getElementById('target') as HTMLParagraphElement;
	targetRect = mockRect(target, { left: 100, top: 100, width: 50, height: 20 });
});

afterEach(() => {
	hideBox();
});

describe('showBox', () => {
	describe('structure', () => {
		it('adds a single host and opens the box when an element is shown', () => {
			showBox(target);

			expect(getHosts()).toHaveLength(1);
			expect(isBoxOpen()).toBe(true);
		});

		it('makes the content box a labelled, focusable, open popover dialog', () => {
			showBox(target);

			const contentBox = getContentBox();
			expect(contentBox.getAttribute('role')).toBe('dialog');
			expect(contentBox.ariaLabel).toBe('dialogLabel:p');
			expect(contentBox.lang).toBe('en');
			expect(contentBox.tabIndex).toBe(-1);
			expect(contentBox.popover).toBe('manual');
			expect(contentBox).toHaveAttribute('data-popover-open');
		});

		it('puts the close button, data box and filler in that order', () => {
			showBox(target);

			const classes = [...getContentBox().children].map((child) => child.className);
			expect(classes).toEqual([BOX_CLASS.CLOSE_BUTTON, BOX_CLASS.DATA_BOX, BOX_CLASS.FILLER_BOX]);
		});

		it('renders a titled button as the close button', () => {
			showBox(target);

			const closeButton = query<HTMLButtonElement>(BOX_CLASS.CLOSE_BUTTON);
			expect(closeButton.type).toBe('button');
			expect(closeButton.title).toBe('closeButtonLabel');
		});

		it('renders the metadata of the element', () => {
			showBox(target);

			expect(getMetadata).toHaveBeenCalledWith(target);
			expect(query(BOX_CLASS.DATA_BOX).querySelectorAll(`.${BOX_CLASS.FIELD}`)).toHaveLength(2);
		});

		it('adopts one style sheet shared between boxes', () => {
			document.body.insertAdjacentHTML('beforeend', '<p id="other">Other</p>');
			showBox(target);
			const [firstSheet] = getShadow().adoptedStyleSheets;

			showBox(document.getElementById('other')!);

			expect(getShadow().adoptedStyleSheets).toHaveLength(1);
			expect(getShadow().adoptedStyleSheets[0]).toBe(firstSheet);
		});
	});

	describe('position', () => {
		it('places the box one border above-left of the element and opens it downwards', () => {
			showBox(target);

			// left/top: 100 - border 10; width: max(min-width 350, 50); padding: border / 2;
			// margin: element height 20; filler: 350 - 50 wide, element height 20 tall
			const contentBox = getContentBox();
			expect(contentBox.style.left).toBe('90px');
			expect(contentBox.style.top).toBe('90px');
			expect(contentBox.style.width).toBe('350px');
			expect(query(BOX_CLASS.DATA_BOX).style.paddingTop).toBe('5px');
			expect(query(BOX_CLASS.DATA_BOX).style.marginTop).toBe('20px');
			expect(query(BOX_CLASS.FILLER_BOX).style.display).toBe('block');
			expect(query(BOX_CLASS.FILLER_BOX).style.width).toBe('300px');
			expect(query(BOX_CLASS.CLOSE_BUTTON).dataset.side).toBe('right');
		});

		it('aligns the box to the right edge of the element when it would overflow the viewport', () => {
			mockRect(target, { left: 900, top: 100, width: 50, height: 20 });

			showBox(target);

			// 900 + 350 + 10 > 1024, so left = 900 + 50 - 350 - 10
			expect(getContentBox().style.left).toBe('590px');
			expect(query(BOX_CLASS.CLOSE_BUTTON).dataset.side).toBe('left');
		});

		it('opens the box upwards when the data area does not fit below the element', () => {
			mockRect(target, { left: 100, top: 700, width: 50, height: 20 });

			showBox(target);

			// 720 + 200 + 10 > 768 but 700 - 200 - 10 >= 0, so top = 700 - 10 - 200
			expect(getContentBox().style.top).toBe('490px');
		});
	});

	it('applies the theme once when the box opens', () => {
		showBox(target);

		expect(applyTheme).toHaveBeenCalledOnce();
		expect(applyTheme).toHaveBeenCalledWith(getContentBox(), target, getHost());
	});

	describe('focus', () => {
		it('moves focus into the box when it opens', () => {
			showBox(target);

			expect(document.activeElement).toBe(getHost());
			expect(getShadow().activeElement).toBe(getContentBox());
		});

		it('restores focus to the previously focused element when the box closes', () => {
			document.body.insertAdjacentHTML('beforeend', '<button id="button">Go</button>');
			const button = document.getElementById('button') as HTMLButtonElement;
			button.focus();
			showBox(target);

			hideBox();

			expect(document.activeElement).toBe(button);
		});

		it('leaves focus where it is when it moved to another page element', () => {
			document.body.insertAdjacentHTML(
				'beforeend',
				'<button id="button">Go</button><input id="input">',
			);
			const button = document.getElementById('button') as HTMLButtonElement;
			const input = document.getElementById('input') as HTMLInputElement;
			button.focus();
			showBox(target);
			input.focus();

			hideBox();

			expect(document.activeElement).toBe(input);
		});

		it('closes without restoring focus when the previously focused element was removed', () => {
			document.body.insertAdjacentHTML('beforeend', '<button id="button">Go</button>');
			const button = document.getElementById('button') as HTMLButtonElement;
			button.focus();
			showBox(target);
			button.remove();

			hideBox();

			expect(isBoxOpen()).toBe(false);
			expect(document.activeElement).toBe(document.body);
		});
	});

	describe('when a box is already open', () => {
		it('only moves focus back into the box when the same element is shown again', () => {
			showBox(target);
			const host = getHost();
			getContentBox().blur();

			showBox(target);

			expect(getHosts()).toEqual([host]);
			expect(getMetadata).toHaveBeenCalledOnce();
			expect(document.activeElement).toBe(host);
		});

		it('replaces the box when another element is shown', () => {
			document.body.insertAdjacentHTML('beforeend', '<p id="other">Other</p>');
			showBox(target);
			const oldHost = getHost();

			showBox(document.getElementById('other')!);

			expect(oldHost.isConnected).toBe(false);
			expect(getHosts()).toHaveLength(1);
			expect(getHost()).not.toBe(oldHost);
		});
	});
});

describe('hideBox', () => {
	it('removes the host and disconnects the resize observer', () => {
		showBox(target);
		const host = getHost();

		hideBox();

		expect(host.isConnected).toBe(false);
		expect(isBoxOpen()).toBe(false);
		expect(resizeObservers[0]?.disconnect).toHaveBeenCalledOnce();
	});

	it('does nothing when called again', () => {
		showBox(target);
		hideBox();

		hideBox();

		expect(isBoxOpen()).toBe(false);
		expect(resizeObservers[0]?.disconnect).toHaveBeenCalledOnce();
	});

	it.for([
		{ name: 'scrollend', dispatch: () => window.dispatchEvent(new Event('scrollend')) },
		{ name: 'resize', dispatch: () => window.dispatchEvent(new Event('resize')) },
		{ name: 'dark mode change', dispatch: () => darkModeQuery.dispatchEvent(new Event('change')) },
	])('stops listening to $name when the box is closed', ({ dispatch }) => {
		showBox(target);
		hideBox();

		dispatch();

		// Neither an update frame nor a resize timer was scheduled
		expect(vi.getTimerCount()).toBe(0);
		vi.advanceTimersByTime(1000);
		expect(applyTheme).toHaveBeenCalledOnce();
	});

	it('cancels a pending update and resize timer', () => {
		showBox(target);
		window.dispatchEvent(new Event('scrollend'));
		window.dispatchEvent(new Event('resize'));

		hideBox();

		expect(vi.getTimerCount()).toBe(0);
		vi.advanceTimersByTime(1000);
		expect(applyTheme).toHaveBeenCalledOnce();
	});
});

describe('box events', () => {
	it('closes the box when the close button is clicked', () => {
		showBox(target);

		query(BOX_CLASS.CLOSE_BUTTON).click();

		expect(isBoxOpen()).toBe(false);
	});

	it('keeps clicks inside the box from reaching the page', () => {
		const listener = vi.fn();
		document.addEventListener('click', listener);
		showBox(target);

		query(BOX_CLASS.DATA_BOX).dispatchEvent(
			new MouseEvent('click', { bubbles: true, composed: true }),
		);

		document.removeEventListener('click', listener);
		expect(listener).not.toHaveBeenCalled();
	});

	it('lets clicks on the host reach the page', () => {
		const listener = vi.fn();
		document.addEventListener('click', listener);
		showBox(target);

		getHost().dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));

		document.removeEventListener('click', listener);
		expect(listener).toHaveBeenCalledOnce();
	});
});

describe('color select', () => {
	it('shows the color in hex when hex is picked', () => {
		showBox(target);

		selectFormat('hex');

		// rgb(255, 0, 0) is pure red
		expect(getColorValue().textContent).toBe('#ff0000');
	});

	it('restores the rgb text when rgb is picked again', () => {
		showBox(target);
		selectFormat('hex');

		selectFormat('rgb');

		expect(getColorValue().textContent).toBe('rgb(255, 0, 0)');
	});

	it.for([
		{
			name: 'the field has no data-color',
			arrange: (value: HTMLElement) => delete value.dataset.color,
		},
		{ name: 'the field has no value element', arrange: (value: HTMLElement) => value.remove() },
	])('changes nothing when $name', ({ arrange }) => {
		showBox(target);
		const value = getColorValue();
		arrange(value);

		selectFormat('hex');

		expect(value.textContent).toBe('rgb(255, 0, 0)');
		expect(vi.getTimerCount()).toBe(0);
	});

	it('ignores change events whose target is not an element', () => {
		showBox(target);
		const text = getColorValue().firstChild as Text;

		text.dispatchEvent(new Event('change', { bubbles: true }));

		expect(getColorValue().textContent).toBe('rgb(255, 0, 0)');
		expect(vi.getTimerCount()).toBe(0);
	});

	it('measures the data area again on the next frame when a format is picked', () => {
		showBox(target);
		offsetHeight.mockClear();

		selectFormat('hex');
		vi.advanceTimersToNextFrame();

		expect(offsetHeight).toHaveBeenCalledOnce();
	});

	it('repositions a box opening upwards for its new height when a format is picked', () => {
		mockRect(target, { left: 100, top: 700, width: 50, height: 20 });
		showBox(target);
		// The hex text is shorter and fits on fewer lines
		offsetHeight.mockReturnValue(150);

		selectFormat('hex');
		vi.advanceTimersToNextFrame();

		// 700 - border 10 - data height 150
		expect(getContentBox().style.top).toBe('540px');
	});

	it('updates the text without scheduling an update when the box is closed', () => {
		showBox(target);
		const select = query<HTMLSelectElement>(BOX_CLASS.COLOR_SELECT);
		const value = getColorValue();
		hideBox();

		select.value = 'hex';
		select.dispatchEvent(new Event('change', { bubbles: true }));

		expect(value.textContent).toBe('#ff0000');
		expect(vi.getTimerCount()).toBe(0);
	});
});

describe('repositionBox', () => {
	it('moves the box on the next frame, not before', () => {
		showBox(target);
		mockRect(target, { left: 200, top: 100, width: 50, height: 20 });

		repositionBox();
		const leftBeforeFrame = getContentBox().style.left;
		vi.advanceTimersToNextFrame();

		expect(leftBeforeFrame).toBe('90px');
		// 200 - border 10
		expect(getContentBox().style.left).toBe('190px');
	});

	it('measures the element once per frame when called several times', () => {
		showBox(target);
		targetRect.mockClear();

		repositionBox();
		repositionBox();
		repositionBox();
		vi.advanceTimersToNextFrame();

		expect(targetRect).toHaveBeenCalledOnce();
	});

	it('does not recolor the box', () => {
		showBox(target);

		repositionBox();
		vi.advanceTimersToNextFrame();

		expect(applyTheme).toHaveBeenCalledOnce();
	});

	it('writes no styles when the layout is unchanged', () => {
		showBox(target);
		getContentBox().style.left = '0px';

		repositionBox();
		vi.advanceTimersToNextFrame();

		expect(getContentBox().style.left).toBe('0px');
	});

	it('writes the styles when the element moved', () => {
		showBox(target);
		getContentBox().style.left = '0px';
		mockRect(target, { left: 200, top: 100, width: 50, height: 20 });

		repositionBox();
		vi.advanceTimersToNextFrame();

		expect(getContentBox().style.left).toBe('190px');
	});

	it('does not measure the data area again when the box width is unchanged', () => {
		showBox(target);
		offsetHeight.mockClear();
		mockRect(target, { left: 200, top: 100, width: 50, height: 20 });

		repositionBox();
		vi.advanceTimersToNextFrame();

		expect(offsetHeight).not.toHaveBeenCalled();
	});

	it('measures the data area again when the box width changes', () => {
		showBox(target);
		offsetHeight.mockClear();
		mockRect(target, { left: 100, top: 100, width: 400, height: 20 });

		repositionBox();
		vi.advanceTimersToNextFrame();

		// The box is as wide as the element when it's wider than min-width 350
		expect(offsetHeight).toHaveBeenCalledOnce();
		expect(getContentBox().style.width).toBe('400px');
	});

	it('does nothing when no box is open', () => {
		repositionBox();
		vi.advanceTimersToNextFrame();

		expect(isBoxOpen()).toBe(false);
		expect(applyTheme).not.toHaveBeenCalled();
		expect(targetRect).not.toHaveBeenCalled();
	});

	it('hides the box on the next update when the element was removed', () => {
		showBox(target);
		target.remove();

		repositionBox();
		vi.advanceTimersToNextFrame();

		expect(isBoxOpen()).toBe(false);
		expect(getHosts()).toHaveLength(0);
	});
});

describe('recoloring', () => {
	it.for([
		{ name: 'scrolling ends', dispatch: () => window.dispatchEvent(new Event('scrollend')) },
		{
			name: 'the color scheme changes',
			dispatch: () => darkModeQuery.dispatchEvent(new Event('change')),
		},
	])('recolors the box on the next frame when $name', ({ dispatch }) => {
		showBox(target);

		dispatch();
		const callsBeforeFrame = vi.mocked(applyTheme).mock.calls.length;
		vi.advanceTimersToNextFrame();

		expect(callsBeforeFrame).toBe(1);
		expect(applyTheme).toHaveBeenCalledTimes(2);
		expect(applyTheme).toHaveBeenLastCalledWith(getContentBox(), target, getHost());
	});

	it('does not recolor before resizing has settled for 150 ms', () => {
		showBox(target);

		window.dispatchEvent(new Event('resize'));
		vi.advanceTimersByTime(149);

		// Only the resize timer is pending: no update frame has been scheduled yet
		expect(vi.getTimerCount()).toBe(1);
		expect(applyTheme).toHaveBeenCalledOnce();
	});

	it('recolors and measures again one frame after resizing settles', () => {
		showBox(target);
		offsetHeight.mockClear();

		window.dispatchEvent(new Event('resize'));
		vi.advanceTimersByTime(150);
		vi.advanceTimersToNextFrame();

		expect(applyTheme).toHaveBeenCalledTimes(2);
		expect(offsetHeight).toHaveBeenCalledOnce();
	});

	it('restarts the wait when the window resizes again', () => {
		showBox(target);
		window.dispatchEvent(new Event('resize'));
		vi.advanceTimersByTime(100);

		window.dispatchEvent(new Event('resize'));
		vi.advanceTimersByTime(100);
		const callsAfterFirstWait = vi.mocked(applyTheme).mock.calls.length;
		const timersAfterFirstWait = vi.getTimerCount();
		vi.advanceTimersByTime(50);
		vi.advanceTimersToNextFrame();

		// 200 ms after the first resize but only 100 ms after the second: only the new timer waits
		expect(callsAfterFirstWait).toBe(1);
		expect(timersAfterFirstWait).toBe(1);
		expect(applyTheme).toHaveBeenCalledTimes(2);
	});

	it('ignores the first resize observer report', () => {
		showBox(target);

		resizeObservers[0]?.trigger();
		vi.advanceTimersToNextFrame();

		expect(resizeObservers[0]?.observe).toHaveBeenCalledWith(target);
		expect(applyTheme).toHaveBeenCalledOnce();
	});

	it('recolors when the element resizes after the first report', () => {
		showBox(target);
		resizeObservers[0]?.trigger();

		resizeObservers[0]?.trigger();
		vi.advanceTimersToNextFrame();

		expect(applyTheme).toHaveBeenCalledTimes(2);
	});

	it('recolors in a single update when a reposition follows a recolor in the same frame', () => {
		showBox(target);
		targetRect.mockClear();

		window.dispatchEvent(new Event('scrollend'));
		repositionBox();
		vi.advanceTimersToNextFrame();

		expect(targetRect).toHaveBeenCalledOnce();
		expect(applyTheme).toHaveBeenCalledTimes(2);
	});
});
