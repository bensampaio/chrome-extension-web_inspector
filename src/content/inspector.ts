import type { StatusChangedMessage } from '../shared/messages';
import { hideBox, isBoxOpen, repositionBox } from './box';
import { startTracking, stopTracking } from './elements';
import { clearColorCache } from './functions/contrast';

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
	if (event.key !== 'Escape') {
		return;
	}

	// ESC first closes an open Data Box (returning focus to where it was), then deactivates and
	// tells the background page to update the icon
	if (isBoxOpen()) {
		hideBox();
	} else {
		notifyStatusChanged(toggleInspector());
	}
};

// The background doesn't watch navigations (tabs.onUpdated would wake it for every update in every
// tab), yet Chrome keeps a tab's action icon across navigations. So when the page goes away, or into
// the back/forward cache, the inspector turns itself off and resets the icon. A page restored from
// that cache then comes back inactive, matching the icon, with nothing to re-sync on pageshow.
// Messages sent during pagehide are best-effort: if this one is lost the icon stays active on the
// next page until the next click, whose answer always sets the right icon (see background/).
const handlePageHide = (): void => {
	deactivate();
	notifyStatusChanged(false);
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

	// Deactivate and reset the icon when the page is unloaded or enters the back/forward cache
	window.addEventListener('pagehide', handlePageHide, { signal });
};

const deactivate = (): void => {
	controller?.abort();
	controller = null;

	stopTracking();
	hideBox();

	// Colors cached while inspecting this page aren't needed until the next activation
	clearColorCache();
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
