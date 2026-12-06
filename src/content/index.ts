import type { ExtensionMessage, ToggleStatusResponse } from '../shared/messages';
import { toggleInspector } from './inspector';

type MessageListener = Parameters<typeof chrome.runtime.onMessage.addListener>[0];

// The background injects this script on demand (and its page-level styles, index.css, separately).
// Two quick clicks can both inject it before it first answers, and every injection into this page
// runs in the same isolated world. Keeping the listener on that world's global lets a second run
// skip registering another one, which would toggle twice per click. The check asks Chrome rather
// than trusting a flag, so that after an extension reload (when the old script's listener is dead
// and the background injects again) the new run still registers.
declare global {
	var webInspectorListener: MessageListener | undefined;
}

const isRegistered = (listener: MessageListener | undefined): boolean => {
	try {
		return listener !== undefined && chrome.runtime.onMessage.hasListener(listener);
	} catch {
		// "Extension context invalidated"
		return false;
	}
};

// When the extension icon is clicked the background page asks to toggle
const handleMessage = (
	request: ExtensionMessage | undefined,
	_sender: chrome.runtime.MessageSender,
	sendResponse: (response: ToggleStatusResponse) => void,
): void => {
	if (request?.action === 'toggleStatus') {
		sendResponse({ active: toggleInspector() });
	}
};

if (!isRegistered(globalThis.webInspectorListener)) {
	globalThis.webInspectorListener = handleMessage;
	chrome.runtime.onMessage.addListener(handleMessage);
}
