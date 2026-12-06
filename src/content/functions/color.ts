const RGB_REGEX = /^rgb\((?<r>\d+),\s*(?<g>\d+),\s*(?<b>\d+)\)$/;

// Computed styles serialize 'transparent' as a fully transparent black
const TRANSPARENT = 'rgba(0, 0, 0, 0)';

export const rgbToHex = (rgb: string): string => {
	const groups = rgb.match(RGB_REGEX)?.groups;

	// Leave values that aren't plain rgb() (e.g. rgba with alpha) untouched
	if (!groups) {
		return rgb;
	}

	return '#' + Uint8Array.of(Number(groups.r), Number(groups.g), Number(groups.b)).toHex();
};

export const parseColor = (str: string): string => (str === TRANSPARENT ? '' : str);
