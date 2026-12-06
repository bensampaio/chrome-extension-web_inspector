// Schemes that are safe to render as clickable links in the Data Box
const LINK_PROTOCOLS = new Set(['http:', 'https:', 'data:', 'blob:']);

// Resolve a (possibly relative) URL against the page, honoring <base href>
export const parseSourceURL = (str: string | null | undefined): string | null | undefined =>
	str ? (URL.parse(str, document.baseURI)?.href ?? str) : str;

export const isLinkableURL = (str: string): boolean =>
	LINK_PROTOCOLS.has(URL.parse(str)?.protocol ?? '');

export const parseBackgroundImage = (str: string): string => {
	const match = str.match(/^url\((?<quote>["']?)(?<url>.*?)\k<quote>\)$/);
	return parseSourceURL(match?.groups?.url) ?? '';
};
