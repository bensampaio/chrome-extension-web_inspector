import { describe, expect, it } from 'vitest';
import {
	CONTAINER_SELECTOR,
	ELEMENT_CLASS,
	EMBEDDED_SELECTOR,
	FORM_SELECTOR,
	INSPECTABLE_SELECTOR,
	MULTIMEDIA_SELECTOR,
	TEXT_CONTROL_SELECTOR,
} from './constants';

const SVG_NS = 'http://www.w3.org/2000/svg';

// SVG elements need their namespace; everything else is an HTML element (custom ones included)
const element = (tag: string): Element =>
	tag === 'svg' ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);

const input = (type?: string): HTMLInputElement => {
	const control = document.createElement('input');

	if (type !== undefined) {
		control.setAttribute('type', type);
	}

	return control;
};

describe('ELEMENT_CLASS', () => {
	it('is prefixed so it stays unique in the page', () => {
		expect(ELEMENT_CLASS.startsWith('chrome-extension-wi-')).toBe(true);
	});
});

describe('INSPECTABLE_SELECTOR', () => {
	it.for([
		'a',
		'p',
		'span',
		'div',
		'li',
		'td',
		'h1',
		'label',
		'img',
		'svg',
		'video',
		'iframe',
		'object',
		'button',
		'input',
		'select',
		'textarea',
		'meter',
	])('matches <%s>', (tag) => {
		const target = element(tag);

		const matches = target.matches(INSPECTABLE_SELECTOR);

		expect(matches).toBe(true);
	});

	it.for(['html', 'body', 'section', 'ul', 'table', 'form', 'chrome-extension-wi-box', 'x-foo'])(
		'does not match <%s>',
		(tag) => {
			const target = element(tag);

			const matches = target.matches(INSPECTABLE_SELECTOR);

			expect(matches).toBe(false);
		},
	);
});

describe('CONTAINER_SELECTOR', () => {
	it.for([
		'article',
		'aside',
		'div',
		'fieldset',
		'footer',
		'form',
		'header',
		'main',
		'nav',
		'ol',
		'section',
		'table',
		'ul',
	])('matches <%s>', (tag) => {
		const target = element(tag);

		const matches = target.matches(CONTAINER_SELECTOR);

		expect(matches).toBe(true);
	});

	it.for(['span', 'p', 'li'])('does not match <%s>', (tag) => {
		const target = element(tag);

		const matches = target.matches(CONTAINER_SELECTOR);

		expect(matches).toBe(false);
	});

	it('matches <div>, which is also inspectable', () => {
		const div = element('div');

		const matches = [div.matches(CONTAINER_SELECTOR), div.matches(INSPECTABLE_SELECTOR)];

		expect(matches).toEqual([true, true]);
	});
});

describe('MULTIMEDIA_SELECTOR', () => {
	it.for(['audio', 'canvas', 'img', 'video', 'svg'])('matches <%s>', (tag) => {
		const target = element(tag);

		const matches = target.matches(MULTIMEDIA_SELECTOR);

		expect(matches).toBe(true);
	});

	it.for(['iframe', 'picture', 'div'])('does not match <%s>', (tag) => {
		const target = element(tag);

		const matches = target.matches(MULTIMEDIA_SELECTOR);

		expect(matches).toBe(false);
	});
});

describe('EMBEDDED_SELECTOR', () => {
	it.for(['embed', 'iframe', 'object'])('matches <%s>', (tag) => {
		const target = element(tag);

		const matches = target.matches(EMBEDDED_SELECTOR);

		expect(matches).toBe(true);
	});

	it.for(['img', 'video', 'frame'])('does not match <%s>', (tag) => {
		const target = element(tag);

		const matches = target.matches(EMBEDDED_SELECTOR);

		expect(matches).toBe(false);
	});
});

describe('FORM_SELECTOR', () => {
	it.for(['button', 'input', 'meter', 'output', 'progress', 'select', 'textarea'])(
		'matches <%s>',
		(tag) => {
			const target = element(tag);

			const matches = target.matches(FORM_SELECTOR);

			expect(matches).toBe(true);
		},
	);

	it.for(['label', 'option', 'form', 'fieldset'])('does not match <%s>', (tag) => {
		const target = element(tag);

		const matches = target.matches(FORM_SELECTOR);

		expect(matches).toBe(false);
	});
});

describe('TEXT_CONTROL_SELECTOR', () => {
	it.for([
		{ type: undefined },
		{ type: 'text' },
		{ type: 'email' },
		{ type: 'number' },
		{ type: 'submit' },
	])('matches <input> when type is $type', ({ type }) => {
		const control = input(type);

		const matches = control.matches(TEXT_CONTROL_SELECTOR);

		expect(matches).toBe(true);
	});

	it.for(['button', 'select', 'textarea', 'output'])('matches <%s>', (tag) => {
		const control = element(tag);

		const matches = control.matches(TEXT_CONTROL_SELECTOR);

		expect(matches).toBe(true);
	});

	it.for([
		{ type: 'checkbox' },
		{ type: 'radio' },
		{ type: 'range' },
		{ type: 'color' },
		{ type: 'image' },
	])('does not match <input> when type is $type', ({ type }) => {
		const control = input(type);

		const matches = control.matches(TEXT_CONTROL_SELECTOR);

		expect(matches).toBe(false);
	});

	// The selector's `i` flag makes type values case-insensitive, as in Chrome. happy-dom ignores the
	// flag ('[type="checkbox" i]' doesn't match type="CHECKBOX"), so this fails here although the
	// selector is correct. Remove `.fails` when happy-dom supports it.
	it.fails('does not match <input> when type is CHECKBOX', () => {
		const control = input('CHECKBOX');

		const matches = control.matches(TEXT_CONTROL_SELECTOR);

		expect(matches).toBe(false);
	});

	it.for(['meter', 'progress'])('does not match <%s>', (tag) => {
		const control = element(tag);

		const matches = control.matches(TEXT_CONTROL_SELECTOR);

		expect(matches).toBe(false);
	});
});
