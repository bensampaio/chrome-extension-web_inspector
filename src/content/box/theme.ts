import {
	darkModeQuery,
	getCanvasColor,
	getEffectiveBackground,
	type EffectiveBackground,
} from '../functions/background';
import {
	BLACK,
	GRAY_LUMINANCE,
	WHITE,
	adjustUntil,
	contrast,
	gray,
	luminance,
	mix,
	ratio,
	toCss,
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

// How far outside the box the page is sampled
const SAMPLE_OFFSET = 4;

// Grays from min to max, nearest to the given one first (the lower one first on ties). Walks
// outwards from it rather than sorting, as the edge ring searches from a different gray each pass.
function* graysByDistance(from: number, min = 0, max = 255): Generator<number> {
	for (let distance = 0; from - distance >= min || from + distance <= max; distance++) {
		if (from - distance >= min && from - distance <= max) {
			yield from - distance;
		}

		if (distance > 0 && from + distance >= min && from + distance <= max) {
			yield from + distance;
		}
	}
}

// Grays the background may use, so the box always reads as light in light mode and dark in dark
// mode. The edge ring, not the background, is what guarantees contrast with the page.
const LIGHT_BACKGROUNDS = [...graysByDistance(LIGHT_GRAY, 200, 255)];
const DARK_BACKGROUNDS = [...graysByDistance(DARK_GRAY, 0, 60)];

interface Sample {
	color: RGBA;
	// Computed once per pass, as each sample is checked against many grays
	luminance: number;
	weight: number;
}

const toSample = (color: RGBA): Sample => ({ color, luminance: luminance(color), weight: 1 });

// Group colors that are the same, weighting them by how often they show up
const groupColors = (colors: RGBA[]): Sample[] => {
	const samples = new Map<string, Sample>();

	for (const color of colors) {
		const key = toCss(color);
		const sample = samples.get(key);

		if (sample) {
			sample.weight++;
		} else {
			samples.set(key, toSample(color));
		}
	}

	return [...samples.values()];
};

// The topmost page element at a point, skipping the box host. Points clamped back into the box
// (when it touches the viewport edge) only find the host, so only then are all elements listed.
const pageElementAt = (host: Element, x: number, y: number): Element | undefined => {
	const hit = document.elementFromPoint(x, y);

	return hit === host
		? document.elementsFromPoint(x, y).find((candidate) => candidate !== host)
		: (hit ?? undefined);
};

// Effective backgrounds of the page just outside the box: its corners and edge midpoints
const samplePageAround = (
	host: Element,
	boxRect: DOMRect,
	canvas: RGBA,
	memo: Map<Element, EffectiveBackground>,
): Sample[] => {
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

			const hit = pageElementAt(
				host,
				Math.min(Math.max(x, 0), maxX),
				Math.min(Math.max(y, 0), maxY),
			);

			colors.push(hit ? getEffectiveBackground(hit, canvas, memo).color : canvas);
		}
	}

	return groupColors(colors);
};

const reachesEdgeContrast = (value: number, samples: Sample[]): boolean =>
	samples.every((sample) => ratio(GRAY_LUMINANCE[value], sample.luminance) >= MIN_EDGE_CONTRAST);

// The gray nearest to the given one reaching 3:1 against every sample. When none does (the page
// mixes very light and very dark colors), the one reaching it against the most predominant colors.
const pickGray = (from: number, samples: Sample[]): number => {
	let best = { value: from, coverage: -1, minContrast: 0 };

	for (const value of graysByDistance(from)) {
		const grayLuminance = GRAY_LUMINANCE[value];
		let coverage = 0;
		let minContrast = Infinity;

		for (const sample of samples) {
			const sampleContrast = ratio(grayLuminance, sample.luminance);
			minContrast = Math.min(minContrast, sampleContrast);

			if (sampleContrast >= MIN_EDGE_CONTRAST) {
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

// Themes already built, by background and edge gray: the page around the box rarely changes them
const themes = new Map<string, Record<string, string>>();

// Box colors: text is black or white (at least 4.58:1 against any gray), the link and close button
// hover are adjusted until they reach 4.5:1. The edge ring reaches 3:1 against the page around.
const buildTheme = (backgroundGray: number, edgeGray: number): Record<string, string> => {
	const key = `${backgroundGray},${edgeGray}`;
	const cached = themes.get(key);

	if (cached) {
		return cached;
	}

	const background = gray(backgroundGray);
	const text = contrast(background, BLACK) >= contrast(background, WHITE) ? BLACK : WHITE;
	const isDark = text === WHITE;
	const link = adjustUntil(isDark ? DARK_LINK : LIGHT_LINK, text, background, MIN_TEXT_CONTRAST);
	const closeHover = adjustUntil(mix(text, background, 0.25), text, background, MIN_TEXT_CONTRAST);

	const theme = {
		'color-scheme': isDark ? 'dark' : 'light',
		'--background': toCss(background),
		'--edge': toCss(gray(edgeGray)),
		'--text': toCss(text),
		'--link': toCss(link),
		'--focus': toCss(link),
		'--close-background': toCss(text),
		'--close-text': toCss(background),
		'--close-border': toCss(background),
		'--close-hover': toCss(closeHover),
	};

	themes.set(key, theme);

	return theme;
};

// Theme last applied to each box, so only the properties that changed are written
const appliedThemes = new WeakMap<HTMLElement, Record<string, string>>();

// Color the box after the page around it. Call once the box is positioned.
export const applyTheme = (contentBox: HTMLElement, element: Element, host: Element): void => {
	const prefersDark = darkModeQuery.matches;
	const canvas = getCanvasColor(prefersDark);
	// The element and the points sampled around the box mostly share ancestors
	const memo = new Map<Element, EffectiveBackground>();
	// Hit testing the samples needs an up-to-date layout anyway, so this doesn't add a forced layout
	const around = samplePageAround(host, contentBox.getBoundingClientRect(), canvas, memo);
	const touching = [toSample(getEffectiveBackground(element, canvas, memo).color), ...around];

	// Background: the gray of the user's color mode nearest to #eee / #222 that already reaches 3:1
	// against everything it touches, or that preferred gray itself
	const backgrounds = prefersDark ? DARK_BACKGROUNDS : LIGHT_BACKGROUNDS;
	const background =
		backgrounds.find((value) => reachesEdgeContrast(value, touching)) ??
		(prefersDark ? DARK_GRAY : LIGHT_GRAY);

	// Edge ring: the gray nearest to the background that reaches 3:1 against the page around the
	// box. It's the background itself, so invisible, when that already contrasts.
	const edge = pickGray(background, around);

	const theme = buildTheme(background, edge);
	const applied = appliedThemes.get(contentBox);

	if (theme === applied) {
		return;
	}

	for (const [property, value] of Object.entries(theme)) {
		if (applied?.[property] !== value) {
			contentBox.style.setProperty(property, value);
		}
	}

	appliedThemes.set(contentBox, theme);
};
