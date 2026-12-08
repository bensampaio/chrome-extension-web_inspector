import { beforeEach, describe, expect, it } from 'vitest';
import { parseCss } from './color';
import {
	adjustUntil,
	BLACK,
	clearColorCache,
	composite,
	contrast,
	GRAY_LUMINANCE,
	gray,
	luminance,
	mix,
	ratio,
	toCss,
	toRgba,
	WHITE,
	type RGBA,
} from './contrast';
import { wcagContrast } from './culori';

const TRANSPARENT: RGBA = { r: 0, g: 0, b: 0, a: 0 };

// Distinct, valid color strings that are not used elsewhere in a test
const fillers = (count: number): string[] =>
	Array.from({ length: count }, (_, i) => `#${i.toString(16).padStart(6, '0')}`);

// Closeness of every channel, for float results
const expectColorCloseTo = (actual: RGBA, expected: RGBA): void => {
	expect(actual.r).toBeCloseTo(expected.r, 2);
	expect(actual.g).toBeCloseTo(expected.g, 2);
	expect(actual.b).toBeCloseTo(expected.b, 2);
	expect(actual.a).toBeCloseTo(expected.a, 2);
};

beforeEach(() => {
	clearColorCache();
});

describe('toRgba', () => {
	it.for([
		{ css: '#ff0000', expected: { r: 255, g: 0, b: 0, a: 1 } },
		{ css: 'rgba(0, 0, 255, 0.25)', expected: { r: 0, g: 0, b: 255, a: 0.25 } },
	])('converts $css to 0-255 channels and 0-1 alpha', ({ css, expected }) => {
		const result = toRgba(css);

		expect(result).toEqual(expected);
	});

	it('maps colors outside sRGB into it', () => {
		// display-p3 red gamut maps to about rgb(255, 11, 12) (full culori build)
		const result = toRgba('color(display-p3 1 0 0)');

		expectColorCloseTo(result, { r: 255, g: 11.09, b: 11.56, a: 1 });
	});

	it.for(['', 'foo', 'hsl(0 100% 50%)'])('returns transparent when %j cannot be parsed', (css) => {
		const result = toRgba(css);

		expect(result).toEqual(TRANSPARENT);
	});

	it('returns a frozen object', () => {
		const result = toRgba('#ff0000');

		expect(Object.isFrozen(result)).toBe(true);
	});

	it('returns the same object when the same string is converted again', () => {
		const first = toRgba('#ff0000');

		const second = toRgba('#ff0000');

		expect(second).toBe(first);
	});

	it('keeps an entry when 511 other strings are converted after it', () => {
		const first = toRgba('red');
		fillers(511).forEach(toRgba);

		const result = toRgba('red');

		expect(result).toBe(first);
	});

	it('clears the cache when a new string is converted after 512 entries', () => {
		const first = toRgba('red');
		fillers(512).forEach(toRgba);

		const result = toRgba('red');

		expect(result).not.toBe(first);
		expect(result).toEqual(first);
	});
});

describe('clearColorCache', () => {
	it('makes the next conversion return a new object', () => {
		const first = toRgba('red');

		clearColorCache();
		const result = toRgba('red');

		expect(result).not.toBe(first);
		expect(result).toEqual(first);
	});

	it('also clears the parsed colors', () => {
		const first = parseCss('red');

		clearColorCache();
		const result = parseCss('red');

		expect(result).not.toBe(first);
	});
});

describe('composite', () => {
	it('returns the top color when it is opaque', () => {
		const top = { r: 10, g: 20, b: 30, a: 1 };

		const result = composite(top, WHITE);

		expect(result).toEqual(top);
	});

	it('returns the bottom color when the top is transparent', () => {
		const result = composite(TRANSPARENT, WHITE);

		expect(result).toEqual(WHITE);
	});

	it('returns transparent when both colors are transparent', () => {
		const result = composite(TRANSPARENT, { r: 255, g: 0, b: 0, a: 0 });

		expect(result).toEqual(TRANSPARENT);
	});

	it('blends half-transparent black over white into opaque mid gray', () => {
		// 0 * 0.5 + 255 * 0.5 = 127.5
		const result = composite({ r: 0, g: 0, b: 0, a: 0.5 }, WHITE);

		expect(result).toEqual({ r: 127.5, g: 127.5, b: 127.5, a: 1 });
	});

	it('blends two translucent colors when neither is opaque', () => {
		// a = 0.5 + 0.5 * 0.5 = 0.75; r = 255 * 0.5 / 0.75 = 170; b = 255 * 0.25 / 0.75 = 85
		const result = composite({ r: 255, g: 0, b: 0, a: 0.5 }, { r: 0, g: 0, b: 255, a: 0.5 });

		expectColorCloseTo(result, { r: 170, g: 0, b: 85, a: 0.75 });
	});
});

describe('luminance', () => {
	it.for([
		{ name: 'black', color: BLACK, expected: 0 },
		{ name: 'white', color: WHITE, expected: 1 },
		// Only the red coefficient remains
		{ name: 'red', color: { r: 255, g: 0, b: 0, a: 1 }, expected: 0.2126 },
		// 10 / 255 = 0.0392 <= 0.04045, so linear: 0.0392 / 12.92 = 0.003035
		{ name: 'gray(10)', color: gray(10), expected: 0.003035 },
		// 128 / 255 = 0.502; ((0.502 + 0.055) / 1.055) ^ 2.4 = 0.2159
		{ name: 'gray(128)', color: gray(128), expected: 0.2159 },
		// Negative channels keep their sign: -linearize(1) * 0.2126
		{ name: 'red -255', color: { r: -255, g: 0, b: 0, a: 1 }, expected: -0.2126 },
	])('is $expected for $name', ({ color, expected }) => {
		const result = luminance(color);

		expect(result).toBeCloseTo(expected, 4);
	});

	it('ignores alpha', () => {
		const result = luminance({ ...WHITE, a: 0 });

		expect(result).toBe(1);
	});
});

describe('GRAY_LUMINANCE', () => {
	it('has the luminance of every gray from 0 to 255, in increasing order', () => {
		const values = [...GRAY_LUMINANCE];

		expect(values).toHaveLength(256);
		values.forEach((value, i) => {
			expect(value).toBe(luminance(gray(i)));
			if (i > 0) expect(value).toBeGreaterThan(values[i - 1]!);
		});
	});
});

describe('ratio', () => {
	it('is 21 between white and black luminances', () => {
		// (1 + 0.05) / (0 + 0.05)
		const result = ratio(1, 0);

		expect(result).toBeCloseTo(21, 10);
	});

	it('is the same in either order', () => {
		const result = [ratio(0.2, 0.7), ratio(0.7, 0.2)];

		expect(result[0]).toBe(result[1]);
	});

	it('is 1 when the luminances are equal', () => {
		const result = ratio(0.3, 0.3);

		expect(result).toBe(1);
	});
});

describe('contrast', () => {
	it.for([
		{ name: 'black', color: BLACK, css: 'rgb(0, 0, 0)' },
		{ name: 'gray(118)', color: gray(118), css: 'rgb(118, 118, 118)' },
		{ name: 'gray(119)', color: gray(119), css: 'rgb(119, 119, 119)' },
		{ name: 'red', color: { r: 255, g: 0, b: 0, a: 1 }, css: 'rgb(255, 0, 0)' },
	])('matches culori wcagContrast for $name on white', ({ color, css }) => {
		const expected = wcagContrast(css, 'rgb(255, 255, 255)');

		const result = contrast(color, WHITE);

		expect(result).toBeCloseTo(expected, 4);
	});

	it.for([
		// gray(118) is the lightest gray passing WCAG AA (4.5) on white, gray(119) the darkest failing
		{ name: 'black', color: BLACK, expected: 21 },
		{ name: 'gray(118)', color: gray(118), expected: 4.542 },
		{ name: 'gray(119)', color: gray(119), expected: 4.478 },
	])('is $expected for $name on white', ({ color, expected }) => {
		const result = contrast(color, WHITE);

		expect(result).toBeCloseTo(expected, 2);
	});
});

describe('mix', () => {
	const a: RGBA = { r: 0, g: 0, b: 0, a: 1 };
	const b: RGBA = { r: 119, g: 119, b: 119, a: 0 };

	it.for([
		{ t: 0, expected: a },
		{ t: 0.5, expected: { r: 59.5, g: 59.5, b: 59.5, a: 0.5 } },
		{ t: 1, expected: b },
	])('interpolates every channel when t is $t', ({ t, expected }) => {
		const result = mix(a, b, t);

		expect(result).toEqual(expected);
	});
});

describe('toCss', () => {
	it('rounds the channels and keeps alpha', () => {
		const result = toCss({ r: 59.5, g: 59.5, b: 59.5, a: 0.5 });

		expect(result).toBe('rgb(60 60 60 / 0.5)');
	});
});

describe('adjustUntil', () => {
	it('returns the color unchanged when it already has enough contrast', () => {
		const result = adjustUntil(BLACK, BLACK, WHITE, 4.5);

		expect(result).toEqual(BLACK);
	});

	it('returns the first 5% step that reaches the minimum contrast', () => {
		// 128 -> 121.6 (5%, ~4.2:1 on white) -> 115.2 (10%, ~4.73:1, per wcagContrast)
		const result = adjustUntil(gray(128), BLACK, WHITE, 4.5);

		expectColorCloseTo(result, { r: 115.2, g: 115.2, b: 115.2, a: 1 });
		expect(contrast(result, WHITE)).toBeCloseTo(
			wcagContrast('rgb(115.2, 115.2, 115.2)', 'white'),
			4,
		);
	});

	it('returns the target color itself when no step reaches the minimum', () => {
		// Nothing has more than 21:1 contrast
		const result = adjustUntil(gray(128), BLACK, WHITE, 22);

		expect(result).toBe(BLACK);
	});
});
