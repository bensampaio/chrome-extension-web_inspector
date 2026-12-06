import { clearParsedColors, parseCss } from './color';
import { toSrgb } from './culori';

// Color math for WCAG 2 contrast checks. Channels are 0-255, alpha is 0-1.
export interface RGBA {
	r: number;
	g: number;
	b: number;
	a: number;
}

export const BLACK: RGBA = { r: 0, g: 0, b: 0, a: 1 };
export const WHITE: RGBA = { r: 255, g: 255, b: 255, a: 1 };

export const gray = (value: number): RGBA => ({ r: value, g: value, b: value, a: 1 });

// Colors already converted, by CSS string. Cleared when full (pages animating colors keep producing
// new strings) and when the inspector is deactivated.
const MAX_CACHED = 512;
const cache = new Map<string, Readonly<RGBA>>();

export const clearColorCache = (): void => {
	cache.clear();
	clearParsedColors();
};

const clamp = (value: number): number => Math.min(Math.max(value, 0), 1);

// Normalize any CSS color (computed styles may be rgb(), oklch(), color(display-p3 ...), ...) to
// sRGB, gamut mapping colors outside it. Unparseable colors count as transparent.
// The result is shared through the cache, and frozen so callers can't mutate it.
export const toRgba = (css: string): Readonly<RGBA> => {
	const cached = cache.get(css);

	if (cached) {
		return cached;
	}

	const parsed = parseCss(css);
	const rgb = parsed ? toSrgb(parsed) : undefined;
	const color = Object.freeze(
		rgb
			? {
					r: clamp(rgb.r) * 255,
					g: clamp(rgb.g) * 255,
					b: clamp(rgb.b) * 255,
					a: clamp(rgb.alpha ?? 1),
				}
			: { r: 0, g: 0, b: 0, a: 0 },
	);

	if (cache.size >= MAX_CACHED) {
		cache.clear();
	}

	cache.set(css, color);

	return color;
};

// Paint top over bottom (source-over)
export const composite = (top: RGBA, bottom: RGBA): RGBA => {
	const a = top.a + bottom.a * (1 - top.a);

	if (a === 0) {
		return { r: 0, g: 0, b: 0, a: 0 };
	}

	// Written out per channel rather than through a helper closure created on every call
	const bottomAlpha = bottom.a * (1 - top.a);

	return {
		r: (top.r * top.a + bottom.r * bottomAlpha) / a,
		g: (top.g * top.a + bottom.g * bottomAlpha) / a,
		b: (top.b * top.a + bottom.b * bottomAlpha) / a,
		a,
	};
};

// sRGB channel (0-1) to linear light, as WCAG 2 (and culori's wcagContrast) define it
const linearize = (channel: number): number => {
	const abs = Math.abs(channel);

	return abs <= 0.04045
		? channel / 12.92
		: (Math.sign(channel) || 1) * Math.pow((abs + 0.055) / 1.055, 2.4);
};

// WCAG 2 relative luminance, from 0 (black) to 1 (white). Alpha is ignored.
export const luminance = ({ r, g, b }: RGBA): number =>
	0.2126 * linearize(r / 255) + 0.7152 * linearize(g / 255) + 0.0722 * linearize(b / 255);

// Luminance of every gray, by value: the theme tests hundreds of grays per pass
export const GRAY_LUMINANCE = Float64Array.from({ length: 256 }, (_, value) =>
	luminance(gray(value)),
);

// WCAG 2 contrast ratio between two luminances, from 1 to 21
export const ratio = (l1: number, l2: number): number =>
	(Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

// WCAG 2 contrast ratio, from 1 to 21. Alpha is ignored: composite translucent colors first.
export const contrast = (a: RGBA, b: RGBA): number => ratio(luminance(a), luminance(b));

// Interpolate from a (t = 0) to b (t = 1)
export const mix = (a: RGBA, b: RGBA, t: number): RGBA => ({
	r: a.r + (b.r - a.r) * t,
	g: a.g + (b.g - a.g) * t,
	b: a.b + (b.b - a.b) * t,
	a: a.a + (b.a - a.a) * t,
});

export const toCss = ({ r, g, b, a }: RGBA): string =>
	`rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)} / ${a})`;

// Move color toward another one (black or white, so it ends at the strongest contrast) in 5% steps
// until it reaches min contrast against the given color
export const adjustUntil = (color: RGBA, toward: RGBA, against: RGBA, min: number): RGBA => {
	for (let step = 0; step <= 20; step++) {
		const candidate = mix(color, toward, step / 20);

		if (contrast(candidate, against) >= min) {
			return candidate;
		}
	}

	return toward;
};
