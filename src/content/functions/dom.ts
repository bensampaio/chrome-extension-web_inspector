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

// Create an element, assign its properties and append its children (strings become text nodes)
export const createElement = <K extends keyof HTMLElementTagNameMap>(
	tag: K,
	props: Partial<HTMLElementTagNameMap[K]> = {},
	...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
	const element = Object.assign(document.createElement(tag), props);
	element.append(...children);
	return element;
};

// CSS names of the style properties set so far, e.g. paddingTop -> padding-top. Only a handful of
// properties are ever set, so convert each once rather than on every call.
const cssNames = new Map<string, string>();

const toCssName = (property: string): string => {
	let name = cssNames.get(property);

	if (name === undefined) {
		name = property.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase());
		cssNames.set(property, name);
	}

	return name;
};

// Apply a map of styles, adding 'px' to numeric values like jQuery's .css() did
export const setStyles = (element: HTMLElement, styles: StyleMap): void => {
	for (const [property, value] of Object.entries(styles)) {
		if (value !== undefined) {
			// setProperty takes CSS names
			element.style.setProperty(
				toCssName(property),
				typeof value === 'number' ? `${value}px` : value,
			);
		}
	}
};

// Content-box size (what jQuery's .width() / .height() returned)
export const getContentSize = (
	element: Element,
	styles: CSSStyleDeclaration,
): { width: number; height: number } => {
	const rect = element.getBoundingClientRect();
	const sum = (...properties: BoxProperty[]): number =>
		properties.reduce((total, property) => total + (Number.parseFloat(styles[property]) || 0), 0);

	return {
		width: rect.width - sum('paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'),
		height: rect.height - sum('paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'),
	};
};
