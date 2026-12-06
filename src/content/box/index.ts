import { CSS_CLASS } from '../constants';
import { rgbToHex } from '../functions/color';
import { createDiv, createElement, isElement, setStyles } from '../functions/dom';
import { getMetadata } from '../metadata';
import boxStyles from './box.css?inline';
import { computeBoxLayout, getBoxWidth } from './layout';
import { renderFields } from './template';

// Unstyled custom element hosting the Data Box in a closed shadow root, which keeps page styles out.
// A custom tag never matches INSPECTABLE_LEAF_SELECTOR, so elements.ts ignores it.
const HOST_TAG = 'chrome-extension-wi-box';

// The Data Box currently shown and the element it inspects
interface OpenBox {
	element: Element;
	host: HTMLElement;
	contentBox: HTMLDivElement;
	dataBox: HTMLDivElement;
	fillerBox: HTMLDivElement;
	closeButton: HTMLDivElement;
	resizeObserver: ResizeObserver;
}

let openBox: OpenBox | null = null;
let repositionFrame = 0;

// Switch a color field between its RGB and HEX values
const handleColorChange = (event: Event): void => {
	const select = isElement(event.target)
		? event.target.closest(`select.${CSS_CLASS.COLOR_SELECT}`)
		: null;

	// The select and its field are created by this script, so instanceof is reliable here
	if (!(select instanceof HTMLSelectElement)) {
		return;
	}

	const field = select.previousElementSibling;

	if (!(field instanceof HTMLElement)) {
		return;
	}

	// Cache both formats on first change ('' counts as missing, hence ||= rather than ??=)
	field.dataset.rgb ||= field.textContent ?? '';
	field.dataset.hex ||= rgbToHex(field.dataset.rgb);

	field.textContent = select.value === 'hex' ? field.dataset.hex : field.dataset.rgb;
};

const positionBox = ({
	element: elementToInspect,
	contentBox,
	dataBox,
	fillerBox,
	closeButton,
}: OpenBox): void => {
	const contentBoxComputed = getComputedStyle(contentBox);

	// Measure before applying the width, which can change the viewport size (a horizontal scrollbar may appear).
	// clientWidth/clientHeight exclude the scrollbars, unlike window.innerWidth/innerHeight.
	const viewportWidth = document.documentElement.clientWidth;
	const viewportHeight = document.documentElement.clientHeight;

	const elementRect = elementToInspect.getBoundingClientRect();

	const boxWidth = getBoxWidth(Number.parseFloat(contentBoxComputed.minWidth), elementRect.width);
	const boxBorder = Number.parseFloat(contentBoxComputed.borderTopWidth);

	// Set Content Box Width
	setStyles(contentBox, { width: boxWidth });

	// Height of the data area (padding included, margins excluded so it's stable across calls)
	const dataHeight = dataBox.offsetHeight;

	const layout = computeBoxLayout({
		elementRect,
		scrollX: window.scrollX,
		scrollY: window.scrollY,
		viewportWidth,
		viewportHeight,
		boxWidth,
		boxBorder,
		dataHeight,
	});

	closeButton.dataset.side = layout.closeButtonSide;

	setStyles(fillerBox, layout.fillerBox);
	setStyles(dataBox, layout.dataBox);
	setStyles(contentBox, layout.contentBox);
};

export const hideBox = (): void => {
	cancelAnimationFrame(repositionFrame);
	openBox?.resizeObserver.disconnect();
	openBox?.host.remove();
	openBox = null;
};

// Keep the open Data Box attached to its element, at most once per frame (on resize, scroll or
// when the element itself changes size)
export const repositionBox = (): void => {
	cancelAnimationFrame(repositionFrame);
	repositionFrame = requestAnimationFrame(() => {
		if (openBox) {
			positionBox(openBox);
		}
	});
};

export const showBox = (elementToInspect: Element): void => {
	const host = document.createElement(HOST_TAG);

	// As a popover the Content Box is drawn in the top layer, above everything on the page whatever
	// its z-index, and positioned from the document origin. Being inside the shadow root, only
	// box.css can style it.
	const contentBox = createDiv(CSS_CLASS.CONTENT_BOX);
	contentBox.popover = 'manual';
	const dataBox = createDiv(CSS_CLASS.DATA_BOX);
	const fillerBox = createDiv(CSS_CLASS.FILLER_BOX);
	const closeButton = createDiv(CSS_CLASS.CLOSE_BUTTON, 'X');

	// Set Content Box Events (clicks inside the box must not reach the page or close the box)
	contentBox.addEventListener('click', (event) => {
		event.stopPropagation();
	});

	contentBox.addEventListener('change', handleColorChange);

	closeButton.addEventListener('click', hideBox);

	// Add Data Box to the Content Box
	dataBox.append(renderFields(getMetadata(elementToInspect)));
	contentBox.append(closeButton, dataBox, fillerBox);

	host.attachShadow({ mode: 'closed' }).append(createElement('style', {}, boxStyles), contentBox);

	// Add the box to the page, in the top layer
	document.body.append(host);
	contentBox.showPopover();

	const box: OpenBox = {
		element: elementToInspect,
		host,
		contentBox,
		dataBox,
		fillerBox,
		closeButton,
		resizeObserver: new ResizeObserver(repositionBox),
	};

	// Set Content Box Styles
	positionBox(box);

	openBox = box;
	box.resizeObserver.observe(elementToInspect);
};
