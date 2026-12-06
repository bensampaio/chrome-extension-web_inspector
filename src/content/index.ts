import './index.css';
import type { ExtensionMessage, ToggleStatusResponse } from '../shared/messages';
import { toggleInspector } from './inspector';

// When the extension icon is clicked the background page asks to toggle
chrome.runtime.onMessage.addListener(
	(
		request: ExtensionMessage | undefined,
		_sender,
		sendResponse: (response: ToggleStatusResponse) => void,
	) => {
		if (request && request.action === 'toggleStatus') {
			sendResponse({ active: toggleInspector() });
		}
	},
);
