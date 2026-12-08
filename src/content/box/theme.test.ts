import { beforeEach, describe, expect, it, vi } from 'vitest';
import { happyDOM, mockRect, stubElementsFromPoint, stubViewport } from '../../test/helpers';
import { createElement } from '../functions/dom';
import { applyTheme } from './theme';

// Expected grays were worked out by brute force over all 256 grays with culori's wcagContrast:
// - nearest light gray (200-255) to 238 reaching 3:1 against everything touching the box, else 238;
//   nearest dark gray (0-60) to 34, else 34
// - edge: nearest gray to the background reaching 3:1 against the page around, else the one
//   reaching it against the most samples (then the highest minimum contrast)
// For example 148 is the lightest gray reaching 3:1 against white (3.03, 149 gives 2.995).

const THEME_PROPERTIES = [
	'color-scheme',
	'--background',
	'--edge',
	'--text',
	'--link',
	'--focus',
	'--close-background',
	'--close-text',
	'--close-border',
	'--close-hover',
];

const css = (value: number): string => `rgb(${value} ${value} ${value} / 1)`;

const readTheme = (contentBox: HTMLElement): Record<string, string> =>
	Object.fromEntries(
		THEME_PROPERTIES.map((property) => [property, contentBox.style.getPropertyValue(property)]),
	);

// A page element painted with the given background color
const pageElement = (backgroundColor: string): HTMLElement => {
	const element = createElement('div');
	element.style.backgroundColor = backgroundColor;
	document.body.append(element);
	return element;
};

describe('applyTheme', () => {
	let contentBox: HTMLElement;
	let host: HTMLElement;

	beforeEach(() => {
		stubViewport(1024, 768);
		host = createElement('div');
		contentBox = createElement('div');
		host.append(contentBox);
		document.body.append(host);
		mockRect(contentBox, { left: 100, top: 100, width: 200, height: 100 });
	});

	describe('sampling', () => {
		it('samples the corners and edge midpoints just outside the box', () => {
			const { elementFromPoint } = stubElementsFromPoint(() => [pageElement('white')]);

			applyTheme(contentBox, pageElement('white'), host);

			// x: left - 4, center, right + 4; y: top - 4, middle, bottom + 4; without the center
			expect(elementFromPoint.mock.calls).toEqual([
				[96, 96],
				[96, 150],
				[96, 204],
				[200, 96],
				[200, 204],
				[304, 96],
				[304, 150],
				[304, 204],
			]);
		});

		it('clamps the points to the viewport when the box touches its edges', () => {
			mockRect(contentBox, { left: 0, top: 0, width: 1024, height: 768 });
			const { elementFromPoint } = stubElementsFromPoint(() => [pageElement('white')]);

			applyTheme(contentBox, pageElement('white'), host);

			expect(elementFromPoint.mock.calls).toEqual([
				[0, 0],
				[0, 384],
				[0, 767],
				[512, 0],
				[512, 767],
				[1023, 0],
				[1023, 384],
				[1023, 767],
			]);
		});

		it('uses the first element below the host when the host is hit', () => {
			const black = pageElement('black');
			const { elementsFromPoint } = stubElementsFromPoint(() => [host, black]);

			applyTheme(contentBox, pageElement('white'), host);

			expect(elementsFromPoint).toHaveBeenCalledTimes(8);
			// Black around the box: the background already contrasts, so the edge is the background
			expect(contentBox.style.getPropertyValue('--edge')).toBe(css(238));
		});

		it.for([
			{ name: 'only the host is hit', hits: (host: HTMLElement) => [host] },
			{ name: 'nothing is hit', hits: () => [] },
		])('samples the canvas when $name', ({ hits }) => {
			stubElementsFromPoint(() => hits(host));

			applyTheme(contentBox, pageElement('white'), host);

			// White canvas around the box: 148 is the lightest gray reaching 3:1 against white
			expect(contentBox.style.getPropertyValue('--edge')).toBe(css(148));
		});
	});

	describe('in light mode', () => {
		it('applies a light theme with an edge reaching 3:1 when the page is white', () => {
			stubElementsFromPoint(() => [pageElement('white')]);

			applyTheme(contentBox, pageElement('white'), host);

			// Black text on #eee. The link reaches 5.03:1 against #eee as is. The close hover is a
			// quarter of the way from black to 238: 59.5, rounded to 60.
			expect(readTheme(contentBox)).toEqual({
				'color-scheme': 'light',
				'--background': css(238),
				'--edge': css(148),
				'--text': css(0),
				'--link': 'rgb(11 100 192 / 1)',
				'--focus': 'rgb(11 100 192 / 1)',
				'--close-background': css(0),
				'--close-text': css(238),
				'--close-border': css(238),
				'--close-hover': css(60),
			});
		});

		it.for([
			// #eee already reaches 18.1:1 against black
			{ name: 'black', color: 'rgb(0, 0, 0)', background: 238, edge: 238 },
			// #eee gives 2.90:1 against gray(140), 241 gives 2.98:1 and 242 gives 3.00:1
			{ name: 'gray(140)', color: 'rgb(140, 140, 140)', background: 242, edge: 242 },
		])(
			'uses gray $background for the background and $edge for the edge when the page is $name',
			({ color, background, edge }) => {
				stubElementsFromPoint(() => [pageElement(color)]);

				applyTheme(contentBox, pageElement(color), host);

				expect(contentBox.style.getPropertyValue('--background')).toBe(css(background));
				expect(contentBox.style.getPropertyValue('--edge')).toBe(css(edge));
			},
		);

		it('picks the edge reaching 3:1 against most samples when none reaches all of them', () => {
			// Left column white (3 samples), middle gray(128) (2), right column black (3): no gray
			// reaches 3:1 against all three. 90 reaches it against white (6.9:1) and black (3.04:1),
			// 6 samples, with the highest minimum contrast among those (1.75:1 against gray(128)).
			const white = pageElement('rgb(255, 255, 255)');
			const mid = pageElement('rgb(128, 128, 128)');
			const black = pageElement('rgb(0, 0, 0)');
			stubElementsFromPoint((x) => [x < 150 ? white : x < 250 ? mid : black]);

			applyTheme(contentBox, pageElement('white'), host);

			expect(contentBox.style.getPropertyValue('--background')).toBe(css(238));
			expect(contentBox.style.getPropertyValue('--edge')).toBe(css(90));
		});
	});

	describe('in dark mode', () => {
		beforeEach(() => {
			happyDOM.settings.device.prefersColorScheme = 'dark';
		});

		it('applies a dark theme when the page canvas is white', () => {
			stubElementsFromPoint(() => [pageElement('transparent')]);

			applyTheme(contentBox, pageElement('transparent'), host);

			// White text on #222, which reaches 15.9:1 against white. The link reaches 7.28:1 as is.
			// The close hover is a quarter of the way from 255 to 34: 199.75, rounded to 200.
			expect(readTheme(contentBox)).toEqual({
				'color-scheme': 'dark',
				'--background': css(34),
				'--edge': css(34),
				'--text': css(255),
				'--link': 'rgb(108 180 255 / 1)',
				'--focus': 'rgb(108 180 255 / 1)',
				'--close-background': css(255),
				'--close-text': css(34),
				'--close-border': css(34),
				'--close-hover': css(200),
			});
		});

		it('raises the edge when the page opts into the dark canvas', () => {
			document.head.innerHTML = '<meta name="color-scheme" content="dark">';
			stubElementsFromPoint(() => [pageElement('transparent')]);

			applyTheme(contentBox, pageElement('transparent'), host);

			// Canvas gray(18): no gray up to 60 reaches 3:1, 97 is the nearest to 34 that does (3.02:1)
			expect(contentBox.style.getPropertyValue('--background')).toBe(css(34));
			expect(contentBox.style.getPropertyValue('--edge')).toBe(css(97));
		});
	});

	describe('caching', () => {
		let around: HTMLElement;
		let element: HTMLElement;

		beforeEach(() => {
			around = pageElement('white');
			element = pageElement('white');
			stubElementsFromPoint(() => [around]);
		});

		it('writes nothing when the theme is unchanged', () => {
			applyTheme(contentBox, element, host);
			const setProperty = vi.spyOn(contentBox.style, 'setProperty');

			applyTheme(contentBox, element, host);

			expect(setProperty).not.toHaveBeenCalled();
		});

		it('writes only the edge when only the page around the box changes', () => {
			applyTheme(contentBox, element, host);
			const setProperty = vi.spyOn(contentBox.style, 'setProperty');
			around = pageElement('black');

			applyTheme(contentBox, element, host);

			// White element and black page: #eee can't reach 3:1 against white, so it stays; the edge
			// goes from 148 (against white) to #eee itself (against black)
			expect(setProperty.mock.calls).toEqual([['--edge', css(238)]]);
		});

		it('writes every property to a new content box', () => {
			applyTheme(contentBox, element, host);
			const otherBox = createElement('div');
			mockRect(otherBox, { left: 100, top: 100, width: 200, height: 100 });
			const setProperty = vi.spyOn(otherBox.style, 'setProperty');

			applyTheme(otherBox, element, host);

			expect(setProperty).toHaveBeenCalledTimes(THEME_PROPERTIES.length);
		});
	});
});
