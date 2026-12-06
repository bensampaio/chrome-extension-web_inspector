import {
	BLACK,
	WHITE,
	adjustUntil,
	composite,
	contrast,
	gray,
	mix,
	toCss,
	toRgba,
	type RGBA,
} from '../functions/contrast';

// WCAG AA minimums: 3:1 for the box edge against the page (non-text, 1.4.11), 4.5:1 for text
const MIN_EDGE_CONTRAST = 3;
const MIN_TEXT_CONTRAST = 4.5;

// Preferred grays (#eee in light mode, #222 in dark mode) and link colors
const LIGHT_GRAY = 238;
const DARK_GRAY = 34;
const LIGHT_LINK: RGBA = { r: 11, g: 100, b: 192, a: 1 };
const DARK_LINK: RGBA = { r: 108, g: 180, b: 255, a: 1 };

// Chrome paints the canvas this color for pages that opt into a dark color scheme
const DARK_CANVAS = gray(18);

// How far outside the box the page is sampled
const SAMPLE_OFFSET = 4;

export const darkModeQuery = matchMedia('(prefers-color-scheme: dark)');

// Grays from min to max, nearest to the given one first
const graysByDistance = (from: number, min = 0, max = 255): number[] =>
	Array.from({ length: max - min + 1 }, (_, i) => min + i).toSorted(
		(a, b) => Math.abs(a - from) - Math.abs(b - from),
	);

// Grays the background may use, so the box always reads as light in light mode and dark in dark
// mode. The edge ring, not the background, is what guarantees contrast with the page.
const LIGHT_BACKGROUNDS = graysByDistance(LIGHT_GRAY, 200, 255);
const DARK_BACKGROUNDS = graysByDistance(DARK_GRAY, 0, 60);

interface Sample {
	color: RGBA;
	weight: number;
}

// The color the page canvas is painted with, below every background
const getCanvasColor = (prefersDark: boolean): RGBA => {
	const declared = [
		getComputedStyle(document.documentElement).colorScheme,
		document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') ?? '',
	].join(' ');

	const supportsDark = declared.includes('dark');
	const supportsLight = declared.includes('light');

	return supportsDark && (prefersDark || !supportsLight) ? DARK_CANVAS : WHITE;
};

// What the element's background actually looks like: its background color composited over its
// ancestors' until one is opaque, then over the canvas. Background images and gradients are
// ignored, only their background-color counts.
const getEffectiveBackground = (element: Element, canvas: RGBA): RGBA => {
	const layers: RGBA[] = [];

	for (let node: Element | null = element; node; node = node.parentElement) {
		const color = toRgba(getComputedStyle(node).backgroundColor);

		if (color.a > 0) {
			layers.push(color);

			if (color.a >= 1) {
				break;
			}
		}
	}

	// Paint from the outermost layer inwards
	return layers.reduceRight((below, layer) => composite(layer, below), canvas);
};

// Group colors that are the same, weighting them by how often they show up
const groupColors = (colors: RGBA[]): Sample[] => {
	const samples = new Map<string, Sample>();

	for (const color of colors) {
		const key = toCss(color);
		const sample = samples.get(key);

		if (sample) {
			sample.weight++;
		} else {
			samples.set(key, { color, weight: 1 });
		}
	}

	return [...samples.values()];
};

// Effective backgrounds of the page just outside the box: its corners and edge midpoints
const samplePageAround = (host: Element, boxRect: DOMRect, canvas: RGBA): Sample[] => {
	const maxX = document.documentElement.clientWidth - 1;
	const maxY = document.documentElement.clientHeight - 1;
	const xs = [
		boxRect.left - SAMPLE_OFFSET,
		boxRect.left + boxRect.width / 2,
		boxRect.right + SAMPLE_OFFSET,
	];
	const ys = [
		boxRect.top - SAMPLE_OFFSET,
		boxRect.top + boxRect.height / 2,
		boxRect.bottom + SAMPLE_OFFSET,
	];
	const colors: RGBA[] = [];

	for (const [col, x] of xs.entries()) {
		for (const [row, y] of ys.entries()) {
			// Skip the center, which is the box itself
			if (col === 1 && row === 1) {
				continue;
			}

			// Points clamped back into the box (when it touches the viewport edge) only find the
			// box host, which is skipped
			const hit = document
				.elementsFromPoint(Math.min(Math.max(x, 0), maxX), Math.min(Math.max(y, 0), maxY))
				.find((candidate) => candidate !== host);

			colors.push(hit ? getEffectiveBackground(hit, canvas) : canvas);
		}
	}

	return groupColors(colors);
};

const reachesEdgeContrast = (value: number, samples: Sample[]): boolean =>
	samples.every(({ color }) => contrast(gray(value), color) >= MIN_EDGE_CONTRAST);

// The first candidate gray reaching 3:1 against every sample. When none does (the page mixes very
// light and very dark colors), the one reaching it against the most predominant colors.
const pickGray = (candidates: number[], samples: Sample[]): number => {
	let best = { value: candidates[0] ?? 0, coverage: -1, minContrast: 0 };

	for (const value of candidates) {
		let coverage = 0;
		let minContrast = Infinity;

		for (const sample of samples) {
			const ratio = contrast(gray(value), sample.color);
			minContrast = Math.min(minContrast, ratio);

			if (ratio >= MIN_EDGE_CONTRAST) {
				coverage += sample.weight;
			}
		}

		if (
			coverage > best.coverage ||
			(coverage === best.coverage && minContrast > best.minContrast)
		) {
			best = { value, coverage, minContrast };
		}

		if (minContrast >= MIN_EDGE_CONTRAST) {
			break;
		}
	}

	return best.value;
};

// Box colors: text is black or white (at least 4.58:1 against any gray), the link and close button
// hover are adjusted until they reach 4.5:1. The edge ring reaches 3:1 against the page around.
const buildTheme = (background: RGBA, edge: RGBA): Record<string, string> => {
	const text = contrast(background, BLACK) >= contrast(background, WHITE) ? BLACK : WHITE;
	const isDark = text === WHITE;
	const link = adjustUntil(isDark ? DARK_LINK : LIGHT_LINK, text, background, MIN_TEXT_CONTRAST);
	const closeHover = adjustUntil(mix(text, background, 0.25), text, background, MIN_TEXT_CONTRAST);

	return {
		'color-scheme': isDark ? 'dark' : 'light',
		'--background': toCss(background),
		'--edge': toCss(edge),
		'--text': toCss(text),
		'--link': toCss(link),
		'--focus': toCss(link),
		'--close-background': toCss(text),
		'--close-text': toCss(background),
		'--close-border': toCss(background),
		'--close-hover': toCss(closeHover),
	};
};

// Color the box after the page around it. Call once the box is positioned.
export const applyTheme = (contentBox: HTMLElement, element: Element, host: Element): void => {
	const prefersDark = darkModeQuery.matches;
	const canvas = getCanvasColor(prefersDark);
	const around = samplePageAround(host, contentBox.getBoundingClientRect(), canvas);
	const touching = [{ color: getEffectiveBackground(element, canvas), weight: 1 }, ...around];

	// Background: the gray of the user's color mode nearest to #eee / #222 that already reaches 3:1
	// against everything it touches, or that preferred gray itself
	const backgrounds = prefersDark ? DARK_BACKGROUNDS : LIGHT_BACKGROUNDS;
	const background =
		backgrounds.find((value) => reachesEdgeContrast(value, touching)) ??
		(prefersDark ? DARK_GRAY : LIGHT_GRAY);

	// Edge ring: the gray nearest to the background that reaches 3:1 against the page around the
	// box. It's the background itself, so invisible, when that already contrasts.
	const edge = pickGray(graysByDistance(background), around);

	for (const [property, value] of Object.entries(buildTheme(gray(background), gray(edge)))) {
		contentBox.style.setProperty(property, value);
	}
};
