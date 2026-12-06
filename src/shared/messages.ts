// Messages exchanged between the service worker (background/) and the content script (content/)

// Keep this file type-only. If background/ and content/ shared a runtime module, the bundler would
// split it into its own chunk, and CRXJS would then load the content script through a dynamic-import
// loader listed in web_accessible_resources instead of emitting a single self-contained file.

export type ToggleStatusMessage = { action: 'toggleStatus' };
export type StatusChangedMessage = { action: 'statusChanged'; active: boolean };
export type ExtensionMessage = ToggleStatusMessage | StatusChangedMessage;

export type ToggleStatusResponse = { active: boolean };
