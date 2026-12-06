import type { StyleMap } from '../types';

// Computed style properties read by getContentSize
type BoxProperty =
	| 'paddingLeft'
	| 'paddingRight'
	| 'paddingTop'
	| 'paddingBottom'
	| 'borderLeftWidth'
	| 'borderRightWidth'
	| 'borderTopWidth'
	| 'borderBottomWidth';

// Checks the node type rather than using instanceof, which fails for nodes from other frames
export const isElement = (target: EventTarget | null): target is Element =>
	target !== null && 'nodeType' in target && target.nodeType === Node.ELEMENT_NODE;

export const createDiv = (className: string, text?: string): HTMLDivElement => {
	const div = document.createElement('div');
	div.className = className;

	if (text) {
		div.textContent = text;
	}

	return div;
};

// Apply a map of styles, adding 'px' to numeric values like jQuery's .css() did
export const setStyles = (element: HTMLElement, styles: StyleMap): void => {
	for (const [property, value] of Object.entries(styles)) {
		if (value !== undefined) {
			// setProperty takes CSS names, e.g. paddingTop -> padding-top
			const cssProperty = property.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase());
			element.style.setProperty(cssProperty, typeof value === 'number' ? value + 'px' : value);
		}
	}
};

// Content-box size (what jQuery's .width() / .height() returned)
export const getContentSize = (
	element: Element,
	styles: CSSStyleDeclaration,
): { width: number; height: number } => {
	const rect = element.getBoundingClientRect();
	const px = (property: BoxProperty): number => parseFloat(styles[property]) || 0;

	return {
		width:
			rect.width -
			px('paddingLeft') -
			px('paddingRight') -
			px('borderLeftWidth') -
			px('borderRightWidth'),
		height:
			rect.height -
			px('paddingTop') -
			px('paddingBottom') -
			px('borderTopWidth') -
			px('borderBottomWidth'),
	};
};
