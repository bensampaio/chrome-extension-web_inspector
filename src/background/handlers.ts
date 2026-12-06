/// <reference types="@crxjs/vite-plugin/client" />

import type {
	ExtensionMessage,
	ToggleStatusMessage,
	ToggleStatusResponse,
} from '../shared/messages';
// Built separately as a self-contained IIFE; crxjs replaces the import with its output path.
// (A plain ?script import would emit an ESM loader that needs web_accessible_resources.)
import contentScript from '../content/index.ts?script&iife';
// Page-level styles of the content script, inserted next to it through the scripting API, which
// (unlike a <style> element added by the script) isn't subject to the page's CSP
import contentStyles from '../content/index.css?inline';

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

// Chrome's error when the tab has no content script yet (first click since the page loaded)
const NO_RECEIVER = 'Receiving end does not exist';

const toggleStatus = (tabId: number) =>
	chrome.tabs.sendMessage<ToggleStatusMessage, ToggleStatusResponse | undefined>(tabId, {
		action: 'toggleStatus',
	});

// The click grants activeTab, which allows injecting into this tab until it navigates elsewhere.
// Chrome still refuses some pages (chrome://, the Web Store, file:// without file access).
const injectContentScript = async (tabId: number): Promise<void> => {
	await chrome.scripting.insertCSS({ target: { tabId }, css: contentStyles });
	await chrome.scripting.executeScript({ target: { tabId }, files: [contentScript] });
};

// When extension icon is clicked, ask the page to toggle and update the icon with the result.
// The icon always comes from the page's answer, so a stale icon (e.g. the page's pagehide message
// was lost on navigation, see content/inspector.ts) is corrected by the next click.
export const handleActionClick = async (tab: chrome.tabs.Tab): Promise<void> => {
	const tabId = tab.id;

	if (tabId === undefined) {
		return;
	}

	try {
		let response: ToggleStatusResponse | undefined;

		try {
			response = await toggleStatus(tabId);
		} catch (error) {
			if (!(Error.isError(error) && error.message.includes(NO_RECEIVER))) {
				throw error;
			}

			await injectContentScript(tabId);
			response = await toggleStatus(tabId);
		}

		// No answer means the inspector can't run there, which also clears a stale active icon
		setIcon(tabId, response?.active ?? false);
	} catch (error) {
		// Expected on pages Chrome doesn't let extensions script
		console.debug('Web Inspector: toggle failed', error);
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
