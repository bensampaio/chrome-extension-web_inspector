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

// Any CSS color in the given format, or unchanged when it can't be parsed or the format is unknown
export const formatColor = (css: string, formatId: string): string => {
	const color = parse(css);
	const format = COLOR_FORMATS.find(({ id }) => id === formatId);

	return (color && format?.format(color)) || css;
};

// Fully transparent colors (e.g. the default background) aren't worth showing
export const parseColor = (css: string): string => (parse(css)?.alpha === 0 ? '' : css);
