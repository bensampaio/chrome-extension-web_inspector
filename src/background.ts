import type { ExtensionMessage, ToggleStatusMessage, ToggleStatusResponse } from './messages';

// The content script (content.ts) owns the active/inactive state of each tab.
// This service worker keeps no state, because MV3 may stop it at any time.

const setIcon = (tabId: number, active: boolean): void => {
	// Resolve from the extension root: a relative path would resolve from dist/, where the worker lives
	const path = chrome.runtime.getURL('img/icon_' + (active ? 'active' : 'inactive') + '.png');

	chrome.action.setIcon({ path: path, tabId: tabId }).catch((error: unknown) => console.error('Web Inspector: setIcon failed', error));
};

// When extension icon is clicked, ask the page to toggle and update the icon with the result
chrome.action.onClicked.addListener((tab) => {
	const tabId = tab.id;

	if (tabId === undefined) {
		return;
	}

	chrome.tabs.sendMessage<ToggleStatusMessage, ToggleStatusResponse | undefined>(tabId, { action: 'toggleStatus' })
		.then((response) => {
			if (response) {
				setIcon(tabId, response.active);
			}
		})
		// Pages without the content script (chrome://, Web Store, tabs opened before install)
		.catch(() => {});
});

// When a tab starts loading a new page its content script starts inactive
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
	if (changeInfo.status === 'loading') {
		setIcon(tabId, false);
	}
});

// When the page changes its own status (e.g. ESC key)
chrome.runtime.onMessage.addListener((request: ExtensionMessage | undefined, sender) => {
	if (request && request.action === 'statusChanged' && sender.tab?.id !== undefined) {
		setIcon(sender.tab.id, request.active);
	}
});
