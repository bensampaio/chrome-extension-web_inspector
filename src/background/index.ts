import { handleActionClick, handleMessage, handleTabUpdated } from './handlers';

// The content script (content/) owns the active/inactive state of each tab.
// This service worker keeps no state, because MV3 may stop it at any time.
// Listeners are registered synchronously at top level so Chrome can wake the worker for them.

chrome.action.onClicked.addListener(handleActionClick);
chrome.tabs.onUpdated.addListener(handleTabUpdated);
chrome.runtime.onMessage.addListener(handleMessage);
