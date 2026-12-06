import type { StyleMap } from '../types';

export interface BoxLayoutInput {
	elementRect: Pick<DOMRect, 'top' | 'bottom' | 'left' | 'width' | 'height'>;
	scrollX: number;
	scrollY: number;
	viewportWidth: number;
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
export const getBoxWidth = (minWidth: number, elementWidth: number): number =>
	Math.max(minWidth, elementWidth);

export const computeBoxLayout = ({
	elementRect,
	scrollX,
	scrollY,
	viewportWidth,
	viewportHeight,
	boxWidth,
	boxBorder,
	dataHeight,
}: BoxLayoutInput): BoxLayout => {
	const { width: elementWidth, height: elementHeight } = elementRect;

	// Page coordinates of the element (the box, in the top layer, is positioned from the document origin)
	const elementTop = elementRect.top + scrollY;
	const elementLeft = elementRect.left + scrollX;

	// Align to the element's right edge when the box would overflow the viewport on the right.
	// Compared in viewport coordinates; viewportWidth excludes the vertical scrollbar.
	const alignRight = elementRect.left + boxWidth + boxBorder > viewportWidth;

	// Open upwards when the data doesn't fit below the element in the visible window but fits above it
	const fitsBelow = elementRect.bottom + dataHeight + boxBorder <= viewportHeight;
	const fitsAbove = elementRect.top - dataHeight - boxBorder >= 0;
	const openUpwards = !fitsBelow && fitsAbove;

	const contentBoxStyles: StyleMap = {};
	const dataBoxStyles: StyleMap = {};
	const fillerBoxStyles: StyleMap = {};
	let closeButtonSide: BoxLayout['closeButtonSide'];

	// Set Horizontal Position
	if (alignRight) {
		contentBoxStyles.left = elementLeft + elementWidth - boxWidth - boxBorder;

		fillerBoxStyles.left = 0;
		fillerBoxStyles.right = 'initial';

		closeButtonSide = 'left';
	} else {
		contentBoxStyles.left = elementLeft - boxBorder;

		fillerBoxStyles.left = 'initial';
		fillerBoxStyles.right = 0;

		closeButtonSide = 'right';
	}

	// Set Vertical Position
	if (openUpwards) {
		// Data area sits above the element, so the box starts one border plus the data height above it
		contentBoxStyles.top = elementTop - boxBorder - dataHeight;

		dataBoxStyles.paddingTop = 0;
		dataBoxStyles.paddingBottom = boxBorder / 2;
		dataBoxStyles.marginTop = 0;
		dataBoxStyles.marginBottom = elementHeight;

		fillerBoxStyles.top = 'initial';
		fillerBoxStyles.bottom = 0;
	} else {
		contentBoxStyles.top = elementTop - boxBorder;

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
