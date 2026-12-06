import { parse, toSrgb, wcagContrast, type Rgb } from './culori';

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

const cache = new Map<string, RGBA>();

const toCulori = ({ r, g, b, a }: RGBA): Rgb => ({
	mode: 'rgb',
	r: r / 255,
	g: g / 255,
	b: b / 255,
	alpha: a,
});

const clamp = (value: number): number => Math.min(Math.max(value, 0), 1);

// Normalize any CSS color (computed styles may be rgb(), oklch(), color(display-p3 ...), ...) to
// sRGB, gamut mapping colors outside it. Unparseable colors count as transparent.
export const toRgba = (css: string): RGBA => {
	const cached = cache.get(css);

	if (cached) {
		return cached;
	}

	const parsed = parse(css);
	const rgb = parsed ? toSrgb(parsed) : undefined;
	const color = rgb
		? {
				r: clamp(rgb.r) * 255,
				g: clamp(rgb.g) * 255,
				b: clamp(rgb.b) * 255,
				a: clamp(rgb.alpha ?? 1),
			}
		: { r: 0, g: 0, b: 0, a: 0 };

	cache.set(css, color);

	return color;
};

// Paint top over bottom (source-over)
export const composite = (top: RGBA, bottom: RGBA): RGBA => {
	const a = top.a + bottom.a * (1 - top.a);

	if (a === 0) {
		return { r: 0, g: 0, b: 0, a: 0 };
	}

	const channel = (t: number, b: number): number => (t * top.a + b * bottom.a * (1 - top.a)) / a;

	return {
		r: channel(top.r, bottom.r),
		g: channel(top.g, bottom.g),
		b: channel(top.b, bottom.b),
		a,
	};
};

// WCAG 2 contrast ratio, from 1 to 21. Alpha is ignored: composite translucent colors first.
export const contrast = (a: RGBA, b: RGBA): number => wcagContrast(toCulori(a), toCulori(b));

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
