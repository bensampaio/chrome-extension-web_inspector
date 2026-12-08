// Schemes that are safe to render as clickable links in the Data Box
const LINK_PROTOCOLS = new Set(['http:', 'https:', 'data:', 'blob:']);

// Resolve a (possibly relative) URL against the page, honoring <base href>
export const parseSourceURL = (str: string | null | undefined): string | null | undefined =>
	str ? (URL.parse(str, document.baseURI)?.href ?? str) : str;

export const isLinkableURL = (str: string): boolean =>
	LINK_PROTOCOLS.has(URL.parse(str)?.protocol ?? '');

// Computed values list every layer, e.g. `url("a.png"), linear-gradient(...)`. Show the first
// layer that is an image URL (gradients have no source).
const URL_LAYER = /(?:^|,\s*)url\((?<quote>["']?)(?<url>.*?)\k<quote>\)(?=\s*(?:,|$))/;

export const parseBackgroundImage = (str: string): string =>
	parseSourceURL(str.match(URL_LAYER)?.groups?.url) ?? '';
