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
} from 'culori/fn';

for (const mode of [modeRgb, modeLrgb, modeP3, modeLab, modeLch, modeOklab, modeOklch]) {
	useMode(mode);
}

// Map colors outside sRGB (e.g. display-p3, oklch) into it the way CSS does, rather than clipping
export const toSrgb = toGamut('rgb', 'oklch');

export { formatHex, formatHex8, formatRgb, parse, wcagContrast } from 'culori/fn';
export type { Color, Rgb } from 'culori/fn';
