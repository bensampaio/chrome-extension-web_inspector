const RGB_REGEX = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/;
const HEX_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'b', 'c', 'd', 'e', 'f'];

const hex = (x: string): string => {
	const n = Number(x);
	return isNaN(n) ? '00' : HEX_DIGITS[(n - (n % 16)) / 16] + HEX_DIGITS[n % 16];
};

export const rgbToHex = (rgb: string): string => {
	const match = rgb.match(RGB_REGEX);

	// Leave values that aren't plain rgb() (e.g. rgba with alpha) untouched
	if (!match) {
		return rgb;
	}

	return '#' + hex(match[1]) + hex(match[2]) + hex(match[3]);
};

export const parseColor = (str: string): string => {
	return str == 'transparent' ? '' : str;
};
