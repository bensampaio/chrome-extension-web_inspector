import { darkModeQuery } from '../functions/background';
import { formatColor } from '../functions/color';
import { createElement, isElement, setStyles } from '../functions/dom';
import { getMetadata } from '../metadata';
import boxStyles from './box.css?inline';
import { BOX_CLASS } from './constants';
import { computeBoxLayout, getBoxWidth } from './layout';
import { renderFields } from './template';
import { applyTheme } from './theme';

// Unstyled custom element hosting the Data Box in a closed shadow root, which keeps page styles out.
// A custom tag never matches INSPECTABLE_SELECTOR, so elements.ts ignores it.
const HOST_TAG = 'chrome-extension-wi-box';

// The Data Box currently shown and the element it inspects
interface OpenBox {
	element: Element;
	host: HTMLElement;
	contentBox: HTMLDivElement;
	dataBox: HTMLDivElement;
	fillerBox: HTMLDivElement;
	closeButton: HTMLButtonElement;
	resizeObserver: ResizeObserver;
	// Removes the listeners added for the box's lifetime
	controller: AbortController;
	// Where focus was before the box opened, restored when it closes
	previousFocus: Element | null;
	// The box's CSS min-width and border, read once: they don't change while it's open
	minWidth: number;
	border: number;
	// Height of the data area and the box width it was measured at. Its content barely changes
	// while open, so it's only measured again (a forced layout) when the width changes, a color
	// format is picked or a resize settles.
	dataHeight: number;
	measuredWidth: number;
	// Layout last written, so scrolling only writes styles when the box actually has to move or flip
	layoutKey: string;
	// Whether the next update also recolors the box (scrolling and resizing only move it)
	themePending: boolean;
	// Recolors the box once a resize settles
	resizeTimer: number;
}

// How long the window must stop resizing before the box is recolored
const RESIZE_SETTLE_DELAY = 150;

let openBox: OpenBox | null = null;
let repositionFrame = 0;

// box.css, parsed once and shared by every box rather than added as a new <style> each time one
// opens. Constructed in this script's world, it belongs to the page's document, so the box's
// shadow root can adopt it; and unlike a <style> element it isn't subject to the page's CSP.
let boxSheet: CSSStyleSheet | null = null;

const getBoxSheet = (): CSSStyleSheet => {
	if (!boxSheet) {
		boxSheet = new CSSStyleSheet();
		boxSheet.replaceSync(boxStyles);
	}

	return boxSheet;
};

// Show a color field in the format picked in its select
const handleColorChange = (event: Event): void => {
	const select = isElement(event.target)
		? event.target.closest(`.${BOX_CLASS.COLOR_SELECT}`)
		: null;

	// The select and its field are created by this script, so instanceof is reliable here
	if (!(select instanceof HTMLSelectElement)) {
		return;
	}

	const field = select
		.closest(`.${BOX_CLASS.FIELD_CONTENT}`)
		?.querySelector(`.${BOX_CLASS.FIELD_VALUE}`);

	if (!(field instanceof HTMLElement) || field.dataset.color === undefined) {
		return;
	}

	field.textContent = formatColor(field.dataset.color, select.value);

	// The new text may wrap differently: measure the data area again and reposition, since a box
	// opening upwards depends on its height
	if (openBox) {
		openBox.measuredWidth = Number.NaN;
		scheduleUpdate(false);
	}
};

const positionBox = (box: OpenBox): void => {
	const { element: elementToInspect, contentBox, dataBox, fillerBox, closeButton } = box;

	// Measure before applying the width, which can change the viewport size (a horizontal scrollbar may appear).
	// clientWidth/clientHeight exclude the scrollbars, unlike window.innerWidth/innerHeight.
	const viewportWidth = document.documentElement.clientWidth;
	const viewportHeight = document.documentElement.clientHeight;

	const elementRect = elementToInspect.getBoundingClientRect();

	const boxWidth = getBoxWidth(box.minWidth, elementRect.width);

	if (boxWidth !== box.measuredWidth) {
		// Set Content Box Width
		setStyles(contentBox, { width: boxWidth });

		// Height of the data area (padding included, margins excluded so it's stable across calls)
		box.dataHeight = dataBox.offsetHeight;
		box.measuredWidth = boxWidth;
	}

	const layout = computeBoxLayout({
		elementRect,
		scrollX: window.scrollX,
		scrollY: window.scrollY,
		viewportWidth,
		viewportHeight,
		boxWidth,
		boxBorder: box.border,
		dataHeight: box.dataHeight,
	});

	// The box is positioned in page coordinates, so while scrolling the layout mostly stays the
	// same: only flipping sides or following an element that moved needs writing
	const layoutKey = JSON.stringify(layout);

	if (layoutKey === box.layoutKey) {
		return;
	}

	box.layoutKey = layoutKey;
	closeButton.dataset.side = layout.closeButtonSide;

	setStyles(fillerBox, layout.fillerBox);
	setStyles(dataBox, layout.dataBox);
	setStyles(contentBox, layout.contentBox);
};

// Move the box, and color it after the page around its new position when asked to
const updateBox = (box: OpenBox): void => {
	// The page removed the element: there's nothing left to point at (it would measure at 0,0)
	if (!box.element.isConnected) {
		hideBox();
		return;
	}

	positionBox(box);

	if (box.themePending) {
		box.themePending = false;
		applyTheme(box.contentBox, box.element, box.host);
	}
};

// Update the open Data Box at most once per frame
const scheduleUpdate = (retheme: boolean): void => {
	if (openBox) {
		openBox.themePending ||= retheme;
	}

	cancelAnimationFrame(repositionFrame);
	repositionFrame = requestAnimationFrame(() => {
		if (openBox) {
			updateBox(openBox);
		}
	});
};

export const isBoxOpen = (): boolean => openBox !== null;

export const hideBox = (): void => {
	cancelAnimationFrame(repositionFrame);

	if (!openBox) {
		return;
	}

	const { host, resizeObserver, controller, previousFocus, resizeTimer } = openBox;
	// From the page the closed shadow root is seen as its host. Only restore focus when it was in the
	// box: after a click elsewhere on the page, focus belongs where the user clicked.
	const hadFocus = document.activeElement === host;

	clearTimeout(resizeTimer);
	resizeObserver.disconnect();
	controller.abort();
	host.remove();
	openBox = null;

	if (hadFocus && previousFocus instanceof HTMLElement && previousFocus.isConnected) {
		previousFocus.focus({ preventScroll: true });
	}
};

// Keep the open Data Box attached to its element while scrolling or resizing. Recoloring waits
// until that ends: the page around the box keeps changing until then.
export const repositionBox = (): void => {
	scheduleUpdate(false);
};

// Move and recolor the box: once scrolling or resizing ends, when the element itself changes size
// or the user switches between light and dark mode
const rethemeBox = (): void => {
	scheduleUpdate(true);
};

// Show the Data Box for an element, replacing any open one. Clicking the element whose box is
// already open just moves focus back into it.
export const showBox = (elementToInspect: Element): void => {
	if (openBox?.element === elementToInspect) {
		openBox.contentBox.focus({ preventScroll: true });
		return;
	}

	hideBox();

	const host = document.createElement(HOST_TAG);

	// As a popover the Content Box is drawn in the top layer, above everything on the page whatever
	// its z-index, and positioned from the document origin. Being inside the shadow root, only
	// box.css can style it.
	// It's a non-modal dialog, named after the inspected element, in the extension's UI language
	// (the shadow root doesn't inherit the page's lang). tabIndex -1 lets it take focus when shown.
	const contentBox = createElement('div', {
		className: BOX_CLASS.CONTENT_BOX,
		popover: 'manual',
		role: 'dialog',
		ariaLabel: chrome.i18n.getMessage('dialogLabel', elementToInspect.localName),
		lang: chrome.i18n.getUILanguage(),
		tabIndex: -1,
	});
	const dataBox = createElement('div', { className: BOX_CLASS.DATA_BOX });
	const fillerBox = createElement('div', { className: BOX_CLASS.FILLER_BOX });

	// The glyph is decorative; the title names the button and shows as a tooltip
	const closeButton = createElement(
		'button',
		{
			type: 'button',
			className: BOX_CLASS.CLOSE_BUTTON,
			title: chrome.i18n.getMessage('closeButtonLabel'),
		},
		createElement('span', { className: BOX_CLASS.CLOSE_ICON, ariaHidden: 'true' }, 'X'),
	);

	// Set Content Box Events (clicks inside the box must not reach the page or close the box)
	contentBox.addEventListener('click', (event) => {
		event.stopPropagation();
	});

	contentBox.addEventListener('change', handleColorChange);

	closeButton.addEventListener('click', hideBox);

	// Add Data Box to the Content Box
	dataBox.append(renderFields(getMetadata(elementToInspect)));
	contentBox.append(closeButton, dataBox, fillerBox);

	const shadowRoot = host.attachShadow({ mode: 'closed' });
	shadowRoot.adoptedStyleSheets = [getBoxSheet()];
	shadowRoot.append(contentBox);

	// Add the box to the page, in the top layer
	document.body.append(host);
	contentBox.showPopover();

	const contentBoxComputed = getComputedStyle(contentBox);

	// A ResizeObserver always reports the element's size once observing starts. The box is
	// positioned and colored for that size just below, so skip that first report and only recolor
	// on later size changes.
	let sizeReported = false;
	const resizeObserver = new ResizeObserver(() => {
		if (sizeReported) {
			rethemeBox();
		}

		sizeReported = true;
	});

	const box: OpenBox = {
		element: elementToInspect,
		previousFocus: document.activeElement,
		host,
		contentBox,
		dataBox,
		fillerBox,
		closeButton,
		resizeObserver,
		controller: new AbortController(),
		minWidth: Number.parseFloat(contentBoxComputed.minWidth),
		border: Number.parseFloat(contentBoxComputed.borderTopWidth),
		dataHeight: 0,
		measuredWidth: Number.NaN,
		layoutKey: '',
		themePending: false,
		resizeTimer: 0,
	};

	// The layout pads the data area by half a border, above or below it. Pad it before it's first
	// measured so its height is the one it keeps once laid out.
	setStyles(dataBox, { paddingTop: box.border / 2 });

	// Set Content Box Styles
	positionBox(box);
	applyTheme(contentBox, elementToInspect, host);

	openBox = box;
	box.resizeObserver.observe(elementToInspect);

	const { signal } = box.controller;

	// Recolor when the user switches between light and dark mode, and once scrolling ends
	darkModeQuery.addEventListener('change', rethemeBox, { signal });
	window.addEventListener('scrollend', rethemeBox, { signal });

	// Recolor (and measure the data area again, as zooming fires resize too) once resizing settles
	window.addEventListener(
		'resize',
		() => {
			clearTimeout(box.resizeTimer);
			box.resizeTimer = window.setTimeout(() => {
				box.measuredWidth = Number.NaN;
				rethemeBox();
			}, RESIZE_SETTLE_DELAY);
		},
		{ signal },
	);

	// Move focus into the box so keyboard and screen reader users land on it (it sits at the end of
	// the page, after everything else in the tab order)
	contentBox.focus({ preventScroll: true });
};
