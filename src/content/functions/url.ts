export const parseSourceURL = (str: string | null | undefined): string | null | undefined => {
	if (str && str.indexOf('://') == -1) {
		str =
			window.location.protocol +
			'//' +
			window.location.host +
			(window.location.port ? ':' + window.location.port : '') +
			(str.charAt(0) == '/' ? '' : '/') +
			str;
	}

	return str;
};

export const parseBackgroundImage = (str: string): string => {
	const match = str.match(/^url\(["']?(.*?)["']?\)$/);
	return match ? (parseSourceURL(match[1]) ?? '') : '';
};
