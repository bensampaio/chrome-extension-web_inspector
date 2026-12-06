import type { StatusChangedMessage } from '../shared/messages';
import { hideBox, repositionBox } from './box';
import { startTracking, stopTracking } from './elements';

let active = false;

const handleKeyDown = (event: KeyboardEvent): void => {
	// If 'ESC' is pressed deactivate and tell the background page to update the icon
	if (event.key === 'Escape') {
		toggleInspector();
		chrome.runtime.sendMessage<StatusChangedMessage>({ action: 'statusChanged', active });
	}
};

const activate = (): void => {
	startTracking();

	// Remove Data Box when user clicks outside
	document.addEventListener('click', hideBox);

	// Deactivate on ESC and move Data Box on resize or scroll
	window.addEventListener('keydown', handleKeyDown);
	window.addEventListener('resize', repositionBox);
	window.addEventListener('scroll', repositionBox);
};

const deactivate = (): void => {
	stopTracking();
	hideBox();

	document.removeEventListener('click', hideBox);
	window.removeEventListener('keydown', handleKeyDown);
	window.removeEventListener('resize', repositionBox);
	window.removeEventListener('scroll', repositionBox);
};

// Change Application Status and return the new one
export const toggleInspector = (): boolean => {
	active = !active;

	if (active) {
		activate();
	}
	else {
		deactivate();
	}

	return active;
};
