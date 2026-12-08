import { beforeEach, describe, expect, it, vi, type Mock, type MockInstance } from 'vitest';
import type { ToggleStatusResponse } from '../shared/messages';
import { flushPromises } from '../test/helpers';
import { handleActionClick, handleMessage } from './handlers';

vi.mock('../content/index.ts?script&iife', () => ({ default: 'assets/content.js' }));
vi.mock('../content/index.css?inline', () => ({ default: '.css{}' }));

const TAB_ID = 7;
const tab = { id: TAB_ID } as chrome.tabs.Tab;

// Chrome's error when the tab has no content script yet
const noReceiver = new Error('Could not establish connection. Receiving end does not exist.');

const expectIcon = (tabId: number, active: boolean): void => {
	const state = active ? 'active' : 'inactive';

	expect(chrome.action.setIcon).toHaveBeenCalledExactlyOnceWith({
		path: `chrome-extension://test/img/icon_${state}.png`,
		tabId,
	});
	expect(chrome.action.setTitle).toHaveBeenCalledExactlyOnceWith({
		tabId,
		title: active ? 'actionTitleActive' : 'actionTitleInactive',
	});
};

// tabs.sendMessage is overloaded, and vi.mocked picks the callback overload that returns void
const sendMessage = (): Mock<(...args: unknown[]) => Promise<ToggleStatusResponse | undefined>> =>
	vi.mocked(chrome.tabs.sendMessage) as unknown as Mock<
		(...args: unknown[]) => Promise<ToggleStatusResponse | undefined>
	>;

let debug: MockInstance<typeof console.debug>;
let error: MockInstance<typeof console.error>;

beforeEach(() => {
	debug = vi.spyOn(console, 'debug').mockImplementation(() => {});
	error = vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('handleActionClick', () => {
	it('does nothing when the tab has no id', async () => {
		await handleActionClick({} as chrome.tabs.Tab);

		expect(chrome.tabs.sendMessage).not.toHaveBeenCalled();
		expect(chrome.scripting.insertCSS).not.toHaveBeenCalled();
		expect(chrome.action.setIcon).not.toHaveBeenCalled();
		expect(chrome.action.setTitle).not.toHaveBeenCalled();
	});

	describe('when the content script answers', () => {
		it('asks the tab to toggle', async () => {
			await handleActionClick(tab);

			expect(chrome.tabs.sendMessage).toHaveBeenCalledExactlyOnceWith(TAB_ID, {
				action: 'toggleStatus',
			});
			expect(chrome.scripting.insertCSS).not.toHaveBeenCalled();
		});

		it('sets the active icon and title when the response is active', async () => {
			sendMessage().mockResolvedValue({ active: true });

			await handleActionClick(tab);

			expectIcon(TAB_ID, true);
		});

		it.for([{ response: { active: false } }, { response: undefined }])(
			'sets the inactive icon and title when the response is $response',
			async ({ response }) => {
				sendMessage().mockResolvedValue(response);

				await handleActionClick(tab);

				expectIcon(TAB_ID, false);
			},
		);
	});

	describe('when the tab has no content script yet', () => {
		it('injects the styles, then the script, then toggles again', async () => {
			sendMessage().mockRejectedValueOnce(noReceiver).mockResolvedValueOnce({ active: true });

			await handleActionClick(tab);

			const insertCSS = vi.mocked(chrome.scripting.insertCSS);
			const executeScript = vi.mocked(chrome.scripting.executeScript);
			const toggle = vi.mocked(chrome.tabs.sendMessage);
			expect(insertCSS).toHaveBeenCalledExactlyOnceWith({
				target: { tabId: TAB_ID },
				css: '.css{}',
			});
			expect(executeScript).toHaveBeenCalledExactlyOnceWith({
				target: { tabId: TAB_ID },
				files: ['assets/content.js'],
			});
			expect(toggle).toHaveBeenCalledTimes(2);
			const [firstToggle, secondToggle] = toggle.mock.invocationCallOrder;
			expect(firstToggle).toBeLessThan(insertCSS.mock.invocationCallOrder[0]);
			expect(insertCSS.mock.invocationCallOrder[0]).toBeLessThan(
				executeScript.mock.invocationCallOrder[0],
			);
			expect(executeScript.mock.invocationCallOrder[0]).toBeLessThan(secondToggle);
			expectIcon(TAB_ID, true);
		});
	});

	describe('when toggling fails', () => {
		it('stops before the script and resets the icon when inserting the styles fails', async () => {
			const failure = new Error('Cannot access a chrome:// URL');
			sendMessage().mockRejectedValueOnce(noReceiver);
			vi.mocked(chrome.scripting.insertCSS).mockRejectedValue(failure);

			await handleActionClick(tab);

			expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
			expect(chrome.tabs.sendMessage).toHaveBeenCalledOnce();
			expect(debug).toHaveBeenCalledExactlyOnceWith('Web Inspector: toggle failed', failure);
			expectIcon(TAB_ID, false);
		});

		it('logs and resets the icon when injecting the script fails', async () => {
			const failure = new Error('Cannot access contents of the page');
			sendMessage().mockRejectedValueOnce(noReceiver);
			vi.mocked(chrome.scripting.executeScript).mockRejectedValue(failure);

			await handleActionClick(tab);

			expect(chrome.tabs.sendMessage).toHaveBeenCalledOnce();
			expect(debug).toHaveBeenCalledExactlyOnceWith('Web Inspector: toggle failed', failure);
			expectIcon(TAB_ID, false);
		});

		it('logs and resets the icon when the second toggle fails', async () => {
			sendMessage().mockRejectedValueOnce(noReceiver).mockRejectedValueOnce(noReceiver);

			await handleActionClick(tab);

			expect(chrome.scripting.insertCSS).toHaveBeenCalledOnce();
			expect(chrome.scripting.executeScript).toHaveBeenCalledOnce();
			expect(chrome.tabs.sendMessage).toHaveBeenCalledTimes(2);
			expect(debug).toHaveBeenCalledExactlyOnceWith('Web Inspector: toggle failed', noReceiver);
			expectIcon(TAB_ID, false);
		});

		it.for([
			{ name: 'another Error', failure: new Error('The tab was closed.') },
			{ name: 'a string', failure: 'Receiving end does not exist' },
		])('does not inject and resets the icon when it rejects with $name', async ({ failure }) => {
			sendMessage().mockRejectedValue(failure);

			await handleActionClick(tab);

			expect(chrome.scripting.insertCSS).not.toHaveBeenCalled();
			expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
			expect(chrome.tabs.sendMessage).toHaveBeenCalledOnce();
			expect(debug).toHaveBeenCalledExactlyOnceWith('Web Inspector: toggle failed', failure);
			expectIcon(TAB_ID, false);
		});
	});

	describe('when updating the icon fails', () => {
		it('logs the error and still resolves when setIcon rejects', async () => {
			const failure = new Error('No tab with id');
			vi.mocked(chrome.action.setIcon).mockRejectedValue(failure);

			await expect(handleActionClick(tab)).resolves.toBeUndefined();
			await flushPromises();

			expect(error).toHaveBeenCalledExactlyOnceWith('Web Inspector: setIcon failed', failure);
		});

		it('logs the error and still resolves when setTitle rejects', async () => {
			const failure = new Error('No tab with id');
			vi.mocked(chrome.action.setTitle).mockRejectedValue(failure);

			await expect(handleActionClick(tab)).resolves.toBeUndefined();
			await flushPromises();

			expect(error).toHaveBeenCalledExactlyOnceWith('Web Inspector: setTitle failed', failure);
		});
	});
});

describe('handleMessage', () => {
	it.for([{ tabId: 3 }, { tabId: 0 }])(
		'updates the icon of tab $tabId when its status changed',
		({ tabId }) => {
			handleMessage(
				{ action: 'statusChanged', active: true },
				{ tab: { id: tabId } as chrome.tabs.Tab },
			);

			expectIcon(tabId, true);
		},
	);

	it('sets the inactive icon when the status changed to inactive', () => {
		handleMessage(
			{ action: 'statusChanged', active: false },
			{ tab: { id: 3 } as chrome.tabs.Tab },
		);

		expectIcon(3, false);
	});

	it.for([
		{
			name: 'a statusChanged message without a tab',
			request: { action: 'statusChanged', active: true },
			sender: {},
		},
		{
			name: 'a toggleStatus message',
			request: { action: 'toggleStatus' },
			sender: { tab: { id: 3 } },
		},
		{ name: 'no message', request: undefined, sender: { tab: { id: 3 } } },
	] as const)('does nothing when it receives $name', ({ request, sender }) => {
		handleMessage(request, sender as chrome.runtime.MessageSender);

		expect(chrome.action.setIcon).not.toHaveBeenCalled();
		expect(chrome.action.setTitle).not.toHaveBeenCalled();
	});
});
