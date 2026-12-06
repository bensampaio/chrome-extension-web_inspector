import type {
	ExtensionMessage,
	ToggleStatusMessage,
	ToggleStatusResponse,
} from '../shared/messages';

const setIcon = (tabId: number, active: boolean): void => {
	// Resolve from the extension root: a relative path would resolve from dist/, where the worker lives
	const path = chrome.runtime.getURL('img/icon_' + (active ? 'active' : 'inactive') + '.png');

	chrome.action
		.setIcon({ path: path, tabId: tabId })
		.catch((error: unknown) => console.error('Web Inspector: setIcon failed', error));
};

// When extension icon is clicked, ask the page to toggle and update the icon with the result
export const handleActionClick = (tab: chrome.tabs.Tab): void => {
	const tabId = tab.id;

	if (tabId === undefined) {
		return;
	}

	chrome.tabs
		.sendMessage<ToggleStatusMessage, ToggleStatusResponse | undefined>(tabId, {
			action: 'toggleStatus',
		})
		.then((response) => {
			if (response) {
				setIcon(tabId, response.active);
			}
		})
		// Pages without the content script (chrome://, Web Store, tabs opened before install)
		.catch(() => {});
};

// When a tab starts loading a new page its content script starts inactive
export const handleTabUpdated = (tabId: number, changeInfo: chrome.tabs.OnUpdatedInfo): void => {
	if (changeInfo.status === 'loading') {
		setIcon(tabId, false);
	}
};

// When the page changes its own status (e.g. ESC key)
export const handleMessage = (
	request: ExtensionMessage | undefined,
	sender: chrome.runtime.MessageSender,
): void => {
	if (request && request.action === 'statusChanged' && sender.tab?.id !== undefined) {
		setIcon(sender.tab.id, request.active);
	}
};
