import { WHITE, composite, gray, toRgba, type RGBA } from './contrast';

// Chrome paints the canvas this color for pages that opt into a dark color scheme
const DARK_CANVAS = gray(18);

export const darkModeQuery = matchMedia('(prefers-color-scheme: dark)');

// The color the page canvas is painted with, below every background
export const getCanvasColor = (prefersDark = darkModeQuery.matches): RGBA => {
	const declared = [
		getComputedStyle(document.documentElement).colorScheme,
		document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') ?? '',
	].join(' ');

	const supportsDark = declared.includes('dark');
	const supportsLight = declared.includes('light');

	return supportsDark && (prefersDark || !supportsLight) ? DARK_CANVAS : WHITE;
};

export interface EffectiveBackground {
	color: RGBA;
	// Whether a background image or gradient is painted between the element and that color, which
	// the color doesn't account for
	hasImage: boolean;
}

// What the element's background actually looks like: its background color composited over its
// ancestors' until one is opaque, then over the canvas. Background images and gradients are
// ignored, only their background-color counts.
// Pass a memo to share ancestors' results between calls with the same canvas (e.g. elements
// sampled around the box in one theme pass): each element is its own layer over its parent's result.
export const getEffectiveBackground = (
	element: Element,
	canvas: RGBA,
	memo?: Map<Element, EffectiveBackground>,
): EffectiveBackground => {
	// Elements up to the first one that is opaque or already resolved, from the element outwards
	const chain: { node: Element; color: RGBA; hasImage: boolean }[] = [];
	let below: EffectiveBackground = { color: canvas, hasImage: false };

	for (let node: Element | null = element; node; node = node.parentElement) {
		const known = memo?.get(node);

		if (known) {
			below = known;
			break;
		}

		const styles = getComputedStyle(node);
		const color = toRgba(styles.backgroundColor);
		const hasImage = styles.backgroundImage !== 'none';

		// Nothing above an opaque layer shows through: it's painted over the canvas alone
		if (color.a >= 1) {
			below = { color: composite(color, canvas), hasImage };
			memo?.set(node, below);
			break;
		}

		chain.push({ node, color, hasImage });
	}

	// Paint from the outermost layer inwards; transparent layers keep what's below
	for (let index = chain.length - 1; index >= 0; index--) {
		const { node, color, hasImage } = chain[index];

		below = {
			color: color.a > 0 ? composite(color, below.color) : below.color,
			hasImage: hasImage || below.hasImage,
		};
		memo?.set(node, below);
	}

	return below;
};
