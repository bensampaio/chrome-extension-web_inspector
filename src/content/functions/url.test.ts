import { describe, expect, it } from 'vitest';
import { isLinkableURL, parseBackgroundImage, parseSourceURL } from './url';

// happy-dom's page URL
const PAGE = 'http://localhost:3000/';

describe('parseSourceURL', () => {
	it.for([{ input: null }, { input: undefined }, { input: '' }])(
		'returns $input unchanged when it is empty',
		({ input }) => {
			const result = parseSourceURL(input);

			expect(result).toBe(input);
		},
	);

	it.for([
		{ input: 'a.png', expected: `${PAGE}a.png` },
		{ input: '/img/a.png', expected: `${PAGE}img/a.png` },
		{ input: '//cdn.x/z', expected: 'http://cdn.x/z' },
		{ input: 'https://example.com/a.png', expected: 'https://example.com/a.png' },
	])('resolves $input to $expected against the page', ({ input, expected }) => {
		const result = parseSourceURL(input);

		expect(result).toBe(expected);
	});

	it('resolves against <base href> when the page has one', () => {
		document.head.innerHTML = '<base href="https://cdn.example.com/assets/">';

		const result = parseSourceURL('a.png');

		expect(result).toBe('https://cdn.example.com/assets/a.png');
	});

	it('returns the input unchanged when it is not a valid URL', () => {
		const result = parseSourceURL('http://[bad');

		expect(result).toBe('http://[bad');
	});
});

describe('isLinkableURL', () => {
	it.for([
		'http://example.com',
		'https://example.com/a?b#c',
		'HTTP://X.COM',
		'data:image/png;base64,AAAA',
		'blob:http://localhost:3000/0f1e',
	])('is true for %s', (url) => {
		const result = isLinkableURL(url);

		expect(result).toBe(true);
	});

	it.for([
		'javascript:alert(1)',
		'mailto:a@example.com',
		'ftp://example.com/a',
		'file:///etc/hosts',
		'chrome-extension://abc/page.html',
		'a.png',
		'/a.png',
		'',
	])('is false for %j', (url) => {
		const result = isLinkableURL(url);

		expect(result).toBe(false);
	});
});

describe('parseBackgroundImage', () => {
	it.for([
		{ input: 'url("a.png")', expected: `${PAGE}a.png` },
		{ input: "url('a.png')", expected: `${PAGE}a.png` },
		{ input: 'url(a.png)', expected: `${PAGE}a.png` },
		{ input: 'url("https://example.com/a.png")', expected: 'https://example.com/a.png' },
		{ input: 'url("a(1).png")', expected: `${PAGE}a(1).png` },
	])('resolves $input to $expected when it is a single url() layer', ({ input, expected }) => {
		const result = parseBackgroundImage(input);

		expect(result).toBe(expected);
	});

	it.for([
		{ input: 'url("a.png"), url("b.png")', expected: `${PAGE}a.png` },
		{ input: 'url(a.png),url(b.png)', expected: `${PAGE}a.png` },
		{ input: 'linear-gradient(red, blue), url("b.png")', expected: `${PAGE}b.png` },
		{
			input: 'radial-gradient(circle, rgb(0, 0, 0), rgb(255, 255, 255)), url("b.png")',
			expected: `${PAGE}b.png`,
		},
	])(
		'returns the first url() layer of $input when there are several layers',
		({ input, expected }) => {
			const result = parseBackgroundImage(input);

			expect(result).toBe(expected);
		},
	);

	it.for(['linear-gradient(red, blue)', 'none', ''])(
		'returns an empty string when %j has no url() layer',
		(input) => {
			const result = parseBackgroundImage(input);

			expect(result).toBe('');
		},
	);
});
