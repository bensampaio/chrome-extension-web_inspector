import type { StatusChangedMessage } from '../shared/messages';
import { hideBox, repositionBox } from './box';
import { startTracking, stopTracking } from './elements';

// Aborting it removes every listener added while active; it only exists while active
let controller: AbortController | null = null;

const notifyStatusChanged = (active: boolean): void => {
	// Promise.try also catches the synchronous "Extension context invalidated" error thrown after
	// the extension is reloaded or updated while this page stays open
	Promise.try(() =>
		chrome.runtime.sendMessage<StatusChangedMessage>({ action: 'statusChanged', active }),
	).catch(() => {});
};

const handleKeyDown = (event: KeyboardEvent): void => {
	// If 'ESC' is pressed deactivate and tell the background page to update the icon
	if (event.key === 'Escape') {
		notifyStatusChanged(toggleInspector());
	}
};

const activate = (): void => {
	controller = new AbortController();
	const { signal } = controller;

	startTracking(signal);

	// Remove Data Box when user clicks outside
	document.addEventListener('click', hideBox, { signal });

	// Deactivate on ESC and move Data Box on resize or scroll
	window.addEventListener('keydown', handleKeyDown, { signal });
	window.addEventListener('resize', repositionBox, { signal });
	window.addEventListener('scroll', repositionBox, { passive: true, signal });
};

const deactivate = (): void => {
	controller?.abort();
	controller = null;

	stopTracking();
	hideBox();
};

// Change Application Status and return the new one
export const toggleInspector = (): boolean => {
	if (controller) {
		deactivate();
	} else {
		activate();
	}

	return controller !== null;
};
