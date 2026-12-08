import { showBox } from './box';
import {
	CONTAINER_SELECTOR,
	ELEMENT_CLASS,
	FORM_SELECTOR,
	INSPECTABLE_SELECTOR,
} from './constants';
import { isElement } from './functions/dom';

// The inspectable element currently under the pointer, the only one carrying ELEMENT_CLASS
let markedElement: Element | null = null;

// The nearest inspectable ancestor-or-self of target that doesn't contain any containers.
// Resolved on demand for the single element an event targets, rather than marking the whole page
// up front. The Data Box host is a custom tag appended to body, so neither it nor its ancestors
// (body, html) ever resolve; events from its closed shadow root are retargeted to the host.
const findInspectable = (target: EventTarget | null): Element | null => {
	for (let element = isElement(target) ? target : null; element; element = element.parentElement) {
		if (element.matches(INSPECTABLE_SELECTOR) && !element.querySelector(CONTAINER_SELECTOR)) {
			return element;
		}
	}

	return null;
};

const markElement = (element: Element | null): void => {
	if (element === markedElement) {
		return;
	}

	markedElement?.classList.remove(ELEMENT_CLASS);
	element?.classList.add(ELEMENT_CLASS);
	markedElement = element;
};

// One delegated listener moves the marker to the element a click would inspect. Boundary events
// only fire when the pointer crosses into another element, so this runs far less often than
// pointermove, and touch taps fire it before their click.
const handlePointerOver = (event: PointerEvent): void => {
	markElement(findInspectable(event.target));
};

// The pointer left the window
const handlePointerOut = (event: PointerEvent): void => {
	if (event.relatedTarget === null) {
		markElement(null);
	}
};

// One delegated listener for every inspectable element. It runs in the capture phase so the page's
// own handlers can't swallow the click, and the closest inspectable element is inspected (not a
// plain child).
const handleClick = (event: MouseEvent): void => {
	const element = findInspectable(event.target);

	if (!element) {
		return;
	}

	event.preventDefault();
	event.stopPropagation();

	// Replaces the open box, unless it's already this element's
	showBox(element);
};

// Form controls react before the click: selects open their picker and fields take focus on
// mousedown, which would cover or scroll the page while inspecting them. The inspected element
// may be inside the control (e.g. a <span> in a <button>), which still takes focus.
const handleMouseDown = (event: MouseEvent): void => {
	if (findInspectable(event.target)?.closest(FORM_SELECTOR)) {
		event.preventDefault();
	}
};

// The listeners are removed when signal aborts
export const startTracking = (signal: AbortSignal): void => {
	document.addEventListener('pointerover', handlePointerOver, { capture: true, signal });
	document.addEventListener('pointerout', handlePointerOut, { capture: true, signal });
	document.addEventListener('click', handleClick, { capture: true, signal });
	document.addEventListener('mousedown', handleMouseDown, { capture: true, signal });
};

export const stopTracking = (): void => {
	markElement(null);
};
