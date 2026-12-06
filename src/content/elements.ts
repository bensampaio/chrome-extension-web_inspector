import { hideBox, showBox } from './box';
import {
	CONTAINER_SELECTOR,
	CSS_CLASS,
	INSPECTABLE_SELECTOR,
	WITHOUT_CONTAINERS_SELECTOR,
} from './constants';
import { isElement } from './functions/dom';

// Elements currently marked as inspectable
const tracked = new Set<Element>();

// Inspectable descendants of root that don't contain any containers
export const findInspectableElements = (root: ParentNode): Element[] => {
	return [...root.querySelectorAll(INSPECTABLE_SELECTOR)].filter((element) =>
		element.matches(WITHOUT_CONTAINERS_SELECTOR),
	);
};

const handleElementClick = (event: Event): void => {
	event.preventDefault();
	event.stopPropagation();

	// Remove existing box
	hideBox();

	// Add new box
	if (isElement(event.target)) {
		showBox(event.target);
	}
};

const addElements = (newElements: Element[]): void => {
	newElements.forEach((element) => {
		element.classList.add(CSS_CLASS.ELEMENT);
		element.addEventListener('click', handleElementClick);
		tracked.add(element);
	});
};

const resetElements = (): void => {
	tracked.forEach((element) => {
		element.classList.remove(CSS_CLASS.ELEMENT);
		element.removeEventListener('click', handleElementClick);
	});
	tracked.clear();
};

const handleElementCreated = (node: Element): void => {
	if (!node.classList.contains(CSS_CLASS.CONTENT_BOX)) {
		const newElements = findInspectableElements(node).filter(
			(element) => !element.classList.contains(CSS_CLASS.ELEMENT),
		);

		// If the created DOM is a inspectable element and doesn't contain any containers
		if (
			!node.classList.contains(CSS_CLASS.ELEMENT) &&
			node.matches(INSPECTABLE_SELECTOR) &&
			!node.querySelector(CONTAINER_SELECTOR)
		) {
			newElements.push(node);
		}

		// Add new Elements to Current Elements List
		addElements(newElements);
	}
};

const observer = new MutationObserver((mutations) => {
	mutations.forEach((mutation) => {
		mutation.addedNodes.forEach((node) => {
			if (isElement(node)) {
				handleElementCreated(node);
			}
		});
	});
});

// Mark the page's inspectable elements and watch for elements added to the page
export const startTracking = (): void => {
	addElements(findInspectableElements(document));
	observer.observe(document.body, { childList: true, subtree: true });
};

export const stopTracking = (): void => {
	observer.disconnect();
	resetElements();
};
