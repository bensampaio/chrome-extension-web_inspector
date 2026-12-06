import { hideBox, showBox } from './box';
import { ELEMENT_CLASS, INSPECTABLE_LEAF_SELECTOR } from './constants';
import { isElement } from './functions/dom';

const ELEMENT_SELECTOR = `.${ELEMENT_CLASS}`;

// Inspectable descendants of root that don't contain any containers
export const findInspectableElements = (root: ParentNode): Element[] => [
	...root.querySelectorAll(INSPECTABLE_LEAF_SELECTOR),
];

// One delegated listener for every marked element. It runs in the capture phase so the page's own
// handlers can't swallow the click, and the closest marked element is inspected (not a plain child).
const handleClick = (event: MouseEvent): void => {
	const element = isElement(event.target) ? event.target.closest(ELEMENT_SELECTOR) : null;

	if (!element) {
		return;
	}

	event.preventDefault();
	event.stopPropagation();

	hideBox();
	showBox(element);
};

const markElements = (elements: Iterable<Element>): void => {
	for (const element of elements) {
		element.classList.add(ELEMENT_CLASS);
	}
};

const handleElementCreated = (node: Element): void => {
	markElements(findInspectableElements(node));

	if (node.matches(INSPECTABLE_LEAF_SELECTOR)) {
		node.classList.add(ELEMENT_CLASS);
	}
};

const observer = new MutationObserver((mutations) => {
	mutations
		.values()
		.flatMap((mutation) => mutation.addedNodes.values())
		.filter(isElement)
		.forEach(handleElementCreated);
});

// Mark the page's inspectable elements and watch for elements added to the page.
// The click listener is removed when signal aborts.
export const startTracking = (signal: AbortSignal): void => {
	markElements(findInspectableElements(document));
	observer.observe(document.body, { childList: true, subtree: true });
	document.addEventListener('click', handleClick, { capture: true, signal });
};

export const stopTracking = (): void => {
	observer.disconnect();

	for (const element of document.querySelectorAll(ELEMENT_SELECTOR)) {
		element.classList.remove(ELEMENT_CLASS);
	}
};
