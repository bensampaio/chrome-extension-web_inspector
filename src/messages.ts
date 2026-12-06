// Messages exchanged between the service worker (background.ts) and the content script (content.ts)

export type ToggleStatusMessage = { action: 'toggleStatus' };
export type StatusChangedMessage = { action: 'statusChanged'; active: boolean };
export type ExtensionMessage = ToggleStatusMessage | StatusChangedMessage;

export type ToggleStatusResponse = { active: boolean };
