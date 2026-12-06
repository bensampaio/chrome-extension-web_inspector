import type {
	ExtensionMessage,
	ToggleStatusMessage,
	ToggleStatusResponse,
} from '../shared/messages';

const setIcon = (tabId: number, active: boolean): void => {
	// Resolve from the extension root: a relative path would resolve from dist/, where the worker lives
	const path = chrome.runtime.getURL(`img/icon_${active ? 'active' : 'inactive'}.png`);

	chrome.action
		.setIcon({ path, tabId })
		.catch((error: unknown) => console.error('Web Inspector: setIcon failed', error));

	// The icon shows the status only by color, so the tooltip (also the button's accessible name) says it
	chrome.action
		.setTitle({
			tabId,
			title: chrome.i18n.getMessage(active ? 'actionTitleActive' : 'actionTitleInactive'),
		})
		.catch((error: unknown) => console.error('Web Inspector: setTitle failed', error));
};

// Chrome's error when the tab has no content script (chrome://, Web Store, tabs opened before install)
const NO_RECEIVER = 'Receiving end does not exist';

// When extension icon is clicked, ask the page to toggle and update the icon with the result
export const handleActionClick = async (tab: chrome.tabs.Tab): Promise<void> => {
	const tabId = tab.id;

	if (tabId === undefined) {
		return;
	}

	try {
		const response = await chrome.tabs.sendMessage<
			ToggleStatusMessage,
			ToggleStatusResponse | undefined
		>(tabId, { action: 'toggleStatus' });

		if (response) {
			setIcon(tabId, response.active);
		}
	} catch (error) {
		if (!(Error.isError(error) && error.message.includes(NO_RECEIVER))) {
			console.error('Web Inspector: toggle failed', error);
		}
	}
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
	if (request?.action === 'statusChanged' && sender.tab?.id !== undefined) {
		setIcon(sender.tab.id, request.active);
	}
};
