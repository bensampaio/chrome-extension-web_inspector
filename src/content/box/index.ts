import { CSS_CLASS } from '../constants';
import { rgbToHex } from '../functions/color';
import { createDiv, isElement, setStyles } from '../functions/dom';
import { getMetadata } from '../metadata';
import { computeBoxLayout, getBoxWidth } from './layout';
import { renderFields } from './template';

// The Data Box currently shown and the element it inspects
interface OpenBox {
	element: Element;
	contentBox: HTMLDivElement;
	dataBox: HTMLDivElement;
	fillerBox: HTMLDivElement;
	closeButton: HTMLDivElement;
}

let openBox: OpenBox | null = null;

// Switch a color field between its RGB and HEX values
const handleColorChange = (event: Event): void => {
	const select = isElement(event.target)
		? event.target.closest('select.' + CSS_CLASS.COLOR_SELECT)
		: null;

	// The select and its field are created by this script, so instanceof is reliable here
	if (!(select instanceof HTMLSelectElement)) {
		return;
	}

	const field = select.previousElementSibling;

	if (!(field instanceof HTMLElement)) {
		return;
	}

	const colorType = select.value;
	const rgbValue = field.dataset.rgb || field.textContent || '';
	const hexValue = field.dataset.hex || rgbToHex(rgbValue);

	// Set values
	field.dataset.rgb = rgbValue;
	field.dataset.hex = hexValue;

	switch (colorType) {
		case 'rgb':
			field.textContent = rgbValue;
			break;

		case 'hex':
			field.textContent = hexValue;
			break;
	}
};

const positionBox = ({
	element: elementToInspect,
	contentBox,
	dataBox,
	fillerBox,
	closeButton,
}: OpenBox): void => {
	const contentBoxComputed = getComputedStyle(contentBox);

	// Measure before applying the width, which can change the viewport height (a horizontal scrollbar may appear)
	const windowWidth = window.innerWidth;
	const viewportHeight = document.documentElement.clientHeight;

	const elementRect = elementToInspect.getBoundingClientRect();

	const boxWidth = getBoxWidth(parseInt(contentBoxComputed.minWidth, 10), elementRect.width);
	const boxBorder = parseInt(contentBoxComputed.borderTopWidth, 10);

	// Set Content Box Width
	setStyles(contentBox, { width: boxWidth });

	// Height of the data area (padding included, margins excluded so it's stable across calls)
	const dataHeight = dataBox.offsetHeight;

	const layout = computeBoxLayout({
		elementRect,
		scrollX: window.scrollX,
		scrollY: window.scrollY,
		windowWidth,
		viewportHeight,
		boxWidth,
		boxBorder,
		dataHeight,
	});

	closeButton.classList.add('top');
	closeButton.classList.remove(layout.closeButtonSide === 'left' ? 'right' : 'left');
	closeButton.classList.add(layout.closeButtonSide);

	setStyles(fillerBox, layout.fillerBox);
	setStyles(dataBox, layout.dataBox);
	setStyles(contentBox, layout.contentBox);
};

export const hideBox = (): void => {
	openBox?.contentBox.remove();
	openBox = null;
};

export const showBox = (elementToInspect: Element): void => {
	const contentBox = createDiv(CSS_CLASS.CONTENT_BOX);
	const dataBox = createDiv(CSS_CLASS.DATA_BOX);
	const fillerBox = createDiv(CSS_CLASS.FILLER_BOX);
	const closeButton = createDiv(CSS_CLASS.CLOSE_BUTTON, 'X');

	// Set Content Box Events
	contentBox.addEventListener('click', (event) => {
		event.stopPropagation();
	});

	contentBox.addEventListener('change', handleColorChange);

	closeButton.addEventListener('click', hideBox);

	// Add Data Box to the Content Box
	dataBox.innerHTML = renderFields(getMetadata(elementToInspect));
	contentBox.append(closeButton, dataBox, fillerBox);

	// Add Content Box to Document
	document.body.append(contentBox);

	const box: OpenBox = { element: elementToInspect, contentBox, dataBox, fillerBox, closeButton };

	// Set Content Box Styles
	positionBox(box);

	openBox = box;
};

// Keep the open Data Box attached to its element (on resize or scroll)
export const repositionBox = (): void => {
	if (openBox) {
		positionBox(openBox);
	}
};
