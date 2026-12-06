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

let context: OffscreenCanvasRenderingContext2D | null = null;
const cache = new Map<string, RGBA>();

// Normalize any CSS color (computed styles may be rgb(), oklch(), color(srgb ...), ...) by painting
// it on a 1x1 canvas and reading the pixel back
export const toRgba = (css: string): RGBA => {
	const cached = cache.get(css);

	if (cached) {
		return cached;
	}

	context ??= new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });

	if (!context) {
		return BLACK;
	}

	context.clearRect(0, 0, 1, 1);
	context.fillStyle = '#0000';
	context.fillStyle = css;
	context.fillRect(0, 0, 1, 1);

	const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
	const color = { r, g, b, a: a / 255 };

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

// WCAG 2 relative luminance
export const luminance = ({ r, g, b }: RGBA): number => {
	const linear = (channel: number): number => {
		const c = channel / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	};

	return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
};

// WCAG 2 contrast ratio, from 1 to 21
export const contrast = (a: RGBA, b: RGBA): number => {
	const la = luminance(a);
	const lb = luminance(b);
	return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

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
