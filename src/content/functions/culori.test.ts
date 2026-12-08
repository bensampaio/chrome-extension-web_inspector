import { describe, expect, it } from 'vitest';
import { parse, toSrgb, type Rgb } from './culori';

describe('parse', () => {
	it.for([
		{ css: 'rgb(255 0 0)', mode: 'rgb' },
		{ css: 'color(srgb-linear 1 0 0)', mode: 'lrgb' },
		{ css: 'color(display-p3 1 0 0)', mode: 'p3' },
		{ css: 'lab(50 40 30)', mode: 'lab' },
		{ css: 'lch(50 40 30)', mode: 'lch' },
		{ css: 'oklab(0.5 0.1 0.1)', mode: 'oklab' },
		{ css: 'oklch(0.7 0.1 200)', mode: 'oklch' },
	])('parses $css into mode $mode when its space is registered', ({ css, mode }) => {
		const color = parse(css);

		expect(color?.mode).toBe(mode);
	});

	it.for(['color(rec2020 1 0 0)', 'color(a98-rgb 1 0 0)', 'color(xyz 1 0 0)', 'hsl(0 100% 50%)'])(
		'returns undefined for %s when its space is not registered',
		(css) => {
			const color = parse(css);

			expect(color).toBeUndefined();
		},
	);
});

describe('toSrgb', () => {
	it('returns the same object when the color is in-gamut rgb', () => {
		const color: Rgb = { mode: 'rgb', r: 0.2, g: 0.4, b: 0.6 };

		const result = toSrgb(color);

		expect(result).toBe(color);
	});

	it('gamut maps rgb channels outside [0, 1] instead of clipping them', () => {
		// rgb(300 -10 0) parses to r = 300/255, g = -10/255. Clipping would give (1, 0, 0); the
		// expected values come from CSS Color 4 gamut mapping in oklch (full culori build, every
		// space registered).
		const color = parse('rgb(300 -10 0)')!;

		const result = toSrgb(color);

		expect(result.mode).toBe('rgb');
		expect(result.r).toBeCloseTo(1, 3);
		expect(result.g).toBeCloseTo(0.3736, 3);
		expect(result.b).toBeCloseTo(0.3068, 3);
	});

	it('converts to rgb when the color is in another space', () => {
		// oklch(0.7 0.1 200) is inside sRGB; values from the full culori build
		const color = parse('oklch(0.7 0.1 200)')!;

		const result = toSrgb(color);

		expect(result.mode).toBe('rgb');
		expect(result.r).toBeCloseTo(0.2518, 3);
		expect(result.g).toBeCloseTo(0.6943, 3);
		expect(result.b).toBeCloseTo(0.7171, 3);
	});

	it('keeps alpha when the color is converted', () => {
		const color = parse('oklch(0.7 0.1 200 / 0.4)')!;

		const result = toSrgb(color);

		expect(result.alpha).toBe(0.4);
	});
});
