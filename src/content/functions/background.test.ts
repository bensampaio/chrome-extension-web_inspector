import { beforeEach, describe, expect, it, type MockInstance } from 'vitest';
import { happyDOM, mockComputedStyle } from '../../test/helpers';
import { getCanvasColor, getEffectiveBackground, type EffectiveBackground } from './background';
import { WHITE, gray } from './contrast';

describe('getCanvasColor', () => {
	it.for([
		{ scheme: 'normal', prefersDark: false },
		{ scheme: 'normal', prefersDark: true },
		{ scheme: 'light', prefersDark: true },
	])(
		'returns white when the page declares $scheme and prefersDark is $prefersDark',
		({ scheme, prefersDark }) => {
			document.documentElement.style.colorScheme = scheme;

			const result = getCanvasColor(prefersDark);

			expect(result).toBe(WHITE);
		},
	);

	it('returns white when the page declares no color scheme', () => {
		const result = getCanvasColor(true);

		expect(result).toBe(WHITE);
	});

	it.for([
		{ scheme: 'dark', prefersDark: false, expected: gray(18) },
		{ scheme: 'dark', prefersDark: true, expected: gray(18) },
		{ scheme: 'light dark', prefersDark: false, expected: WHITE },
		{ scheme: 'light dark', prefersDark: true, expected: gray(18) },
		{ scheme: 'only dark', prefersDark: false, expected: gray(18) },
	])(
		'returns $expected.r gray when the page declares $scheme and prefersDark is $prefersDark',
		({ scheme, prefersDark, expected }) => {
			document.documentElement.style.colorScheme = scheme;

			const result = getCanvasColor(prefersDark);

			expect(result).toEqual(expected);
		},
	);

	it('returns the dark canvas when a meta tag declares dark', () => {
		document.head.innerHTML = '<meta name="color-scheme" content="dark">';

		const result = getCanvasColor(false);

		expect(result).toEqual(gray(18));
	});

	it('combines the meta tag with the CSS color scheme when both are declared', () => {
		// Meta "dark" alone would be dark; with CSS "light" the page supports both
		document.head.innerHTML = '<meta name="color-scheme" content="dark">';
		document.documentElement.style.colorScheme = 'light';

		const light = getCanvasColor(false);
		const dark = getCanvasColor(true);

		expect(light).toBe(WHITE);
		expect(dark).toEqual(gray(18));
	});

	it('resolves a color scheme declared in a stylesheet when it targets :root', () => {
		document.head.innerHTML = '<style>:root { color-scheme: dark; }</style>';

		const result = getCanvasColor(false);

		expect(result).toEqual(gray(18));
	});

	it.for([
		{ preference: 'dark', expected: gray(18) },
		{ preference: 'light', expected: WHITE },
	] as const)(
		'follows the $preference color mode when called without an argument',
		({ preference, expected }) => {
			happyDOM.settings.device.prefersColorScheme = preference;
			document.documentElement.style.colorScheme = 'light dark';

			const result = getCanvasColor();

			expect(result).toEqual(expected);
		},
	);
});

describe('getEffectiveBackground', () => {
	const canvas = WHITE;
	let colors: Record<string, string>;
	let images: Record<string, string>;
	let computedStyle: MockInstance<typeof getComputedStyle>;
	let inner: Element;
	let outer: Element;
	let sibling: Element;

	beforeEach(() => {
		document.body.innerHTML =
			'<div id="outer"><div id="inner"></div><div id="sibling"></div></div>';
		inner = document.getElementById('inner')!;
		outer = document.getElementById('outer')!;
		sibling = document.getElementById('sibling')!;
		colors = {};
		images = {};
		// happy-dom computes '' for unset backgrounds: make them transparent and image-free
		computedStyle = mockComputedStyle((element) => ({
			backgroundColor: colors[element.id] ?? 'transparent',
			backgroundImage: images[element.id] ?? 'none',
		}));
	});

	it('returns the element color and stops walking up when the element is opaque', () => {
		colors.inner = 'rgb(10, 20, 30)';

		const result = getEffectiveBackground(inner, canvas);

		expect(result).toEqual({ color: { r: 10, g: 20, b: 30, a: 1 }, hasImage: false });
		expect(computedStyle).toHaveBeenCalledTimes(1);
	});

	it('returns the canvas when every ancestor is transparent', () => {
		const result = getEffectiveBackground(inner, canvas);

		expect(result).toEqual({ color: WHITE, hasImage: false });
		// inner, outer, body, html
		expect(computedStyle).toHaveBeenCalledTimes(4);
	});

	it('composites a translucent color over a white canvas', () => {
		colors.inner = 'rgba(255, 0, 0, 0.5)';

		const result = getEffectiveBackground(inner, WHITE);

		// Half red over white: r = 255, g = b = 0.5 * 255
		expect(result).toEqual({ color: { r: 255, g: 127.5, b: 127.5, a: 1 }, hasImage: false });
	});

	it('composites a translucent color over a dark canvas', () => {
		colors.inner = 'rgba(255, 0, 0, 0.5)';

		const result = getEffectiveBackground(inner, gray(18));

		// r = 0.5 * 255 + 0.5 * 18, g = b = 0.5 * 18
		expect(result).toEqual({ color: { r: 136.5, g: 9, b: 9, a: 1 }, hasImage: false });
	});

	it('composites translucent layers from the outermost inwards', () => {
		colors.outer = 'rgba(255, 0, 0, 0.5)';
		colors.inner = 'rgba(0, 0, 255, 0.5)';

		const result = getEffectiveBackground(inner, WHITE);

		// Outer over white: (255, 127.5, 127.5). Inner over that: half blue, half the outer result
		expect(result).toEqual({ color: { r: 127.5, g: 63.75, b: 191.25, a: 1 }, hasImage: false });
	});

	it('reports an image when an ancestor below translucent layers has one', () => {
		colors.outer = 'rgba(0, 0, 0, 0.5)';
		images.outer = 'url("a.png")';
		colors.inner = 'rgba(255, 0, 0, 0.5)';

		const result = getEffectiveBackground(inner, canvas);

		expect(result.hasImage).toBe(true);
	});

	it('reports an image when the opaque ancestor that stops the walk has one', () => {
		colors.outer = 'rgb(0, 0, 0)';
		images.outer = 'linear-gradient(red, blue)';
		colors.inner = 'rgba(255, 0, 0, 0.5)';

		const result = getEffectiveBackground(inner, canvas);

		expect(result.hasImage).toBe(true);
	});

	it('reports no image when the element is opaque even if an ancestor has one', () => {
		colors.inner = 'rgb(0, 0, 0)';
		images.outer = 'url("a.png")';

		const result = getEffectiveBackground(inner, canvas);

		expect(result.hasImage).toBe(false);
	});

	it('returns the canvas when a transparent element is detached', () => {
		const detached = document.createElement('div');

		const result = getEffectiveBackground(detached, gray(18));

		expect(result).toEqual({ color: gray(18), hasImage: false });
	});

	describe('with a memo', () => {
		it('stores the result of every element in the chain', () => {
			colors.outer = 'rgba(255, 0, 0, 0.5)';
			colors.inner = 'rgba(0, 0, 255, 0.5)';
			const memo = new Map<Element, EffectiveBackground>();

			const result = getEffectiveBackground(inner, canvas, memo);

			expect(memo.get(inner)).toBe(result);
			// Half red over white
			expect(memo.get(outer)).toEqual({
				color: { r: 255, g: 127.5, b: 127.5, a: 1 },
				hasImage: false,
			});
			expect(memo.get(document.body)).toEqual({ color: WHITE, hasImage: false });
			expect(memo.get(document.documentElement)).toEqual({ color: WHITE, hasImage: false });
		});

		it('stores the result of an opaque element', () => {
			colors.inner = 'rgb(10, 20, 30)';
			const memo = new Map<Element, EffectiveBackground>();

			const result = getEffectiveBackground(inner, canvas, memo);

			expect(memo.get(inner)).toBe(result);
		});

		it("reuses the parent's entry when a sibling is resolved", () => {
			colors.outer = 'rgba(255, 0, 0, 0.5)';
			const memo = new Map<Element, EffectiveBackground>();
			getEffectiveBackground(inner, canvas, memo);
			computedStyle.mockClear();

			const result = getEffectiveBackground(sibling, canvas, memo);

			// Transparent sibling over half red over white
			expect(result).toEqual({ color: { r: 255, g: 127.5, b: 127.5, a: 1 }, hasImage: false });
			expect(computedStyle).toHaveBeenCalledTimes(1);
		});

		it('returns an entry already in the memo as is', () => {
			const known: EffectiveBackground = { color: gray(50), hasImage: true };
			const memo = new Map<Element, EffectiveBackground>([[inner, known]]);

			const result = getEffectiveBackground(inner, canvas, memo);

			expect(result).toBe(known);
			expect(computedStyle).not.toHaveBeenCalled();
		});

		it('composites over a parent entry seeded in the memo', () => {
			colors.inner = 'rgba(255, 0, 0, 0.5)';
			const memo = new Map<Element, EffectiveBackground>([
				[outer, { color: gray(18), hasImage: true }],
			]);

			const result = getEffectiveBackground(inner, canvas, memo);

			// Half red over gray(18): r = 0.5 * 255 + 0.5 * 18, g = b = 0.5 * 18
			expect(result).toEqual({ color: { r: 136.5, g: 9, b: 9, a: 1 }, hasImage: true });
			expect(computedStyle).toHaveBeenCalledTimes(1);
		});
	});
});
