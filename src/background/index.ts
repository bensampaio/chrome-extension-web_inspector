import { handleActionClick, handleMessage } from './handlers';

// The content script (content/) owns the active/inactive state of each tab. It is not declared in
// the manifest: the first click on the action injects it into that tab (see handlers.ts).
// This service worker keeps no state, because MV3 may stop it at any time.
// Listeners are registered synchronously at top level so Chrome can wake the worker for them.
// There is deliberately no tabs.onUpdated listener: it can't be filtered and would wake the worker
// for every update in every tab. The content script reports its own status changes instead.

chrome.action.onClicked.addListener(handleActionClick);
chrome.runtime.onMessage.addListener(handleMessage);
