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

interface EffectiveBackground {
	color: RGBA;
	// Whether a background image or gradient is painted between the element and that color, which
	// the color doesn't account for
	hasImage: boolean;
}

// What the element's background actually looks like: its background color composited over its
// ancestors' until one is opaque, then over the canvas. Background images and gradients are
// ignored, only their background-color counts.
export const getEffectiveBackground = (
	element: Element,
	canvas: RGBA = getCanvasColor(),
): EffectiveBackground => {
	const layers: RGBA[] = [];
	let hasImage = false;

	for (let node: Element | null = element; node; node = node.parentElement) {
		const styles = getComputedStyle(node);
		const color = toRgba(styles.backgroundColor);

		hasImage ||= styles.backgroundImage !== 'none';

		if (color.a > 0) {
			layers.push(color);

			if (color.a >= 1) {
				break;
			}
		}
	}

	// Paint from the outermost layer inwards
	return { color: layers.reduceRight((below, layer) => composite(layer, below), canvas), hasImage };
};
