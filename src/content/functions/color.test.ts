import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
	clearParsedColors,
	COLOR_FORMATS,
	DEFAULT_COLOR_FORMAT,
	formatColor,
	parseColor,
	parseCss,
} from './color';
import { parse } from './culori';

// Spy on culori's parse to check what parseCss caches; it keeps its real behavior
vi.mock('./culori', async (importOriginal) => {
	const original = await importOriginal<typeof import('./culori')>();
	return { ...original, parse: vi.fn(original.parse) };
});

// Distinct, valid color strings that are not used elsewhere in a test
const fillers = (count: number): string[] =>
	Array.from({ length: count }, (_, i) => `#${i.toString(16).padStart(6, '0')}`);

beforeEach(() => {
	clearParsedColors();
});

describe('COLOR_FORMATS', () => {
	it('offers HEX then RGB', () => {
		const formats = COLOR_FORMATS.map(({ id, label }) => ({ id, label }));

		expect(formats).toEqual([
			{ id: 'hex', label: 'HEX' },
			{ id: 'rgb', label: 'RGB' },
		]);
	});
});

describe('DEFAULT_COLOR_FORMAT', () => {
	it('is rgb', () => {
		expect(DEFAULT_COLOR_FORMAT).toBe('rgb');
	});
});

describe('formatColor', () => {
	// Hand-converted, except the last two: values from CSS Color 4 gamut mapping in the full culori
	// build (every space registered). display-p3 red is outside sRGB, so it is mapped, not clipped.
	it.for([
		{ css: 'rgb(255, 0, 0)', format: 'hex', expected: '#ff0000' },
		{ css: 'rgb(255, 0, 0)', format: 'rgb', expected: 'rgb(255, 0, 0)' },
		{ css: 'rgba(255, 0, 0, 0.5)', format: 'hex', expected: '#ff000080' },
		{ css: 'rgba(255, 0, 0, 0.5)', format: 'rgb', expected: 'rgba(255, 0, 0, 0.5)' },
		{ css: '#ff0000ff', format: 'hex', expected: '#ff0000' },
		{ css: '#ff0000ff', format: 'rgb', expected: 'rgb(255, 0, 0)' },
		{ css: 'transparent', format: 'hex', expected: '#00000000' },
		{ css: 'transparent', format: 'rgb', expected: 'rgba(0, 0, 0, 0)' },
		{ css: 'oklch(0.7 0.1 200)', format: 'hex', expected: '#40b1b7' },
		{ css: 'oklch(0.7 0.1 200)', format: 'rgb', expected: 'rgb(64, 177, 183)' },
		{ css: 'color(display-p3 1 0 0)', format: 'hex', expected: '#ff0b0c' },
		{ css: 'color(display-p3 1 0 0)', format: 'rgb', expected: 'rgb(255, 11, 12)' },
	])('formats $css as $expected when the format is $format', ({ css, format, expected }) => {
		const result = formatColor(css, format);

		expect(result).toBe(expected);
	});

	it('returns the input unchanged when the format is unknown', () => {
		const result = formatColor('rgb(255, 0, 0)', 'hsl');

		expect(result).toBe('rgb(255, 0, 0)');
	});

	it.for(['hsl(0 100% 50%)', 'foo', ''])(
		'returns the input unchanged when %j cannot be parsed',
		(css) => {
			const result = formatColor(css, 'hex');

			expect(result).toBe(css);
		},
	);
});

describe('parseColor', () => {
	it.for(['transparent', 'rgba(0, 0, 0, 0)', '#ff000000'])(
		'returns an empty string when %s is fully transparent',
		(css) => {
			const result = parseColor(css);

			expect(result).toBe('');
		},
	);

	it.for(['rgb(255, 0, 0)', 'rgba(0, 0, 0, 0.5)', 'oklch(0.7 0.1 200)', 'foo', ''])(
		'returns %j unchanged when it is not fully transparent',
		(css) => {
			const result = parseColor(css);

			expect(result).toBe(css);
		},
	);
});

describe('parseCss', () => {
	it('returns the same object when the same string is parsed again', () => {
		const first = parseCss('rgb(255, 0, 0)');

		const second = parseCss('rgb(255, 0, 0)');

		expect(second).toBe(first);
		expect(first).toEqual({ mode: 'rgb', r: 1, g: 0, b: 0 });
	});

	it('parses an unparseable string only once', () => {
		parseCss('foo');

		const result = parseCss('foo');

		expect(result).toBeUndefined();
		expect(vi.mocked(parse)).toHaveBeenCalledTimes(1);
	});

	it('keeps an entry when 511 other strings are parsed after it', () => {
		const first = parseCss('red');
		fillers(511).forEach(parseCss);

		const result = parseCss('red');

		expect(result).toBe(first);
	});

	it('clears the cache when a new string is parsed after 512 entries', () => {
		const first = parseCss('red');
		fillers(512).forEach(parseCss);

		const result = parseCss('red');

		expect(result).not.toBe(first);
		expect(result).toEqual(first);
	});
});

describe('clearParsedColors', () => {
	it('makes the next parse return a new object', () => {
		const first = parseCss('red');

		clearParsedColors();
		const result = parseCss('red');

		expect(result).not.toBe(first);
		expect(result).toEqual(first);
	});
});
