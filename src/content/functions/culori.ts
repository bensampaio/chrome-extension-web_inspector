// culori's tree-shakable entry point: only the color spaces registered here are bundled, and
// parsing, converting and formatting only work for them. Registered: the spaces computed colors
// commonly use (rgb(), color(srgb-linear | display-p3 ...), lab/lch, oklab/oklch). Rarer ones
// (a98-rgb, prophoto-rgb, rec2020, xyz) don't parse: the select shows them as computed and the
// theme treats them as transparent.
import {
	modeLab,
	modeLch,
	modeLrgb,
	modeOklab,
	modeOklch,
	modeP3,
	modeRgb,
	toGamut,
	useMode,
	type Color,
	type Rgb,
} from 'culori/fn';

for (const mode of [modeRgb, modeLrgb, modeP3, modeLab, modeLch, modeOklab, modeOklch]) {
	useMode(mode);
}

const toGamutSrgb = toGamut('rgb', 'oklch');

const inUnitRange = (value: number) => value >= 0 && value <= 1;

// Map colors outside sRGB (e.g. display-p3, oklch) into it the way CSS does, rather than clipping.
// Computed styles are almost always in-gamut rgb(), returned as-is instead of round-tripping them
// through oklch (which only adds float noise). Callers must not mutate the result.
export const toSrgb = (color: Color): Rgb =>
	color.mode === 'rgb' && inUnitRange(color.r) && inUnitRange(color.g) && inUnitRange(color.b)
		? color
		: toGamutSrgb(color);

export { formatHex, formatHex8, formatRgb, parse, wcagContrast } from 'culori/fn';
export type { Color, Rgb } from 'culori/fn';
