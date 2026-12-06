import type { StyleMap } from '../types';

export interface BoxLayoutInput {
	elementRect: Pick<DOMRect, 'top' | 'bottom' | 'left' | 'width' | 'height'>;
	scrollX: number;
	scrollY: number;
	windowWidth: number;
	viewportHeight: number;
	boxWidth: number;
	boxBorder: number;
	dataHeight: number;
}

export interface BoxLayout {
	contentBox: StyleMap;
	dataBox: StyleMap;
	fillerBox: StyleMap;
	closeButtonSide: 'left' | 'right';
}

// The box is at least its CSS min-width, and as wide as the element when that is wider
export const getBoxWidth = (minWidth: number, elementWidth: number): number => {
	return elementWidth > minWidth ? elementWidth : minWidth;
};

export const computeBoxLayout = ({
	elementRect,
	scrollX,
	scrollY,
	windowWidth,
	viewportHeight,
	boxWidth,
	boxBorder,
	dataHeight,
}: BoxLayoutInput): BoxLayout => {
	const elementWidth = elementRect.width;
	const elementHeight = elementRect.height;

	const elementPosition = {
		top: elementRect.top + scrollY,
		left: elementRect.left + scrollX,
	};
	const boxPosition = {
		top: elementPosition.top - boxBorder,
		left: elementPosition.left - boxBorder,
		right: elementPosition.left + boxWidth + boxBorder,
	};

	// Open upwards when the data doesn't fit below the element in the visible window but fits above it
	const fitsBelow = elementRect.bottom + dataHeight + boxBorder <= viewportHeight;
	const fitsAbove = elementRect.top - dataHeight - boxBorder >= 0;
	const openUpwards = !fitsBelow && fitsAbove;

	const contentBoxStyles: StyleMap = {};
	const dataBoxStyles: StyleMap = {};
	const fillerBoxStyles: StyleMap = {};
	let closeButtonSide: BoxLayout['closeButtonSide'];

	// Set Horizontal Position
	if (boxPosition.right > windowWidth) {
		contentBoxStyles.left = 'initial';
		contentBoxStyles.right = windowWidth - (elementPosition.left + elementWidth + boxBorder);

		fillerBoxStyles.left = 0;
		fillerBoxStyles.right = 'initial';

		closeButtonSide = 'left';
	} else {
		contentBoxStyles.left = boxPosition.left;
		contentBoxStyles.right = 'initial';

		fillerBoxStyles.left = 'initial';
		fillerBoxStyles.right = 0;

		closeButtonSide = 'right';
	}

	// Set Vertical Position
	if (openUpwards) {
		// Data area sits above the element, so the box starts one border plus the data height above it
		contentBoxStyles.top = elementPosition.top - boxBorder - dataHeight;
		contentBoxStyles.bottom = 'initial';

		dataBoxStyles.paddingTop = 0;
		dataBoxStyles.paddingBottom = boxBorder / 2;
		dataBoxStyles.marginTop = 0;
		dataBoxStyles.marginBottom = elementHeight;

		fillerBoxStyles.top = 'initial';
		fillerBoxStyles.bottom = 0;
	} else {
		contentBoxStyles.top = boxPosition.top;
		contentBoxStyles.bottom = 'initial';

		dataBoxStyles.paddingTop = boxBorder / 2;
		dataBoxStyles.paddingBottom = 0;
		dataBoxStyles.marginTop = elementHeight;
		dataBoxStyles.marginBottom = 0;

		fillerBoxStyles.top = 0;
		fillerBoxStyles.bottom = 'initial';
	}

	// Set Filler Box Width and Height
	if (boxWidth > elementWidth) {
		fillerBoxStyles.width = boxWidth - elementWidth;
		fillerBoxStyles.height = elementHeight;
		fillerBoxStyles.display = 'block';
	} else {
		fillerBoxStyles.display = 'none';
	}

	return {
		contentBox: contentBoxStyles,
		dataBox: dataBoxStyles,
		fillerBox: fillerBoxStyles,
		closeButtonSide,
	};
};
