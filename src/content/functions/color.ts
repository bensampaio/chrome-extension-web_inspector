import { formatHex, formatHex8, formatRgb, parse, toSrgb, type Color } from './culori';

interface ColorFormat {
	id: string;
	label: string;
	format: (color: Color) => string | undefined;
}

// Formats offered by the color select, in order. Add an entry to offer a new one.
export const COLOR_FORMATS = [
	{
		id: 'hex',
		label: 'HEX',
		format: (color) => {
			const rgb = toSrgb(color);
			return (rgb.alpha ?? 1) < 1 ? formatHex8(rgb) : formatHex(rgb);
		},
	},
	{
		id: 'rgb',
		label: 'RGB',
		format: (color) => formatRgb(toSrgb(color)),
	},
] as const satisfies ColorFormat[];

export type ColorFormatId = (typeof COLOR_FORMATS)[number]['id'];

export const DEFAULT_COLOR_FORMAT: ColorFormatId = 'rgb';

const FORMATS_BY_ID = new Map<string, ColorFormat>(
	COLOR_FORMATS.map((format) => [format.id, format]),
);

// A page uses few distinct colors, and the same computed string is parsed for its field, its
// formatted text and its contrast: parse each once. Cleared when full, so pages animating colors
// can't grow it without bound.
const MAX_PARSED = 512;
const parsed = new Map<string, Color | undefined>();

// culori's parse, memoized. Callers share the result, so they must not mutate it.
export const parseCss = (css: string): Color | undefined => {
	if (parsed.has(css)) {
		return parsed.get(css);
	}

	if (parsed.size >= MAX_PARSED) {
		parsed.clear();
	}

	const color = parse(css);
	parsed.set(css, color);

	return color;
};

export const clearParsedColors = (): void => {
	parsed.clear();
};

// Any CSS color in the given format, or unchanged when it can't be parsed or the format is unknown
export const formatColor = (css: string, formatId: string): string => {
	const color = parseCss(css);
	const format = FORMATS_BY_ID.get(formatId);

	return (color && format?.format(color)) || css;
};

// Fully transparent colors (e.g. the default background) aren't worth showing
export const parseColor = (css: string): string => (parseCss(css)?.alpha === 0 ? '' : css);
