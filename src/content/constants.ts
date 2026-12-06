// Class name added to the page's inspectable elements (styled in index.css). It lives in the page's
// own DOM, so it's prefixed to stay unique.
export const ELEMENT_CLASS = 'chrome-extension-wi-element';

const CONTAINER_TAGS = new Set([
	'ARTICLE',
	'ASIDE',
	'DIV',
	'FIELDSET',
	'FOOTER',
	'FORM',
	'HEADER',
	'MAIN',
	'NAV',
	'OL',
	'SECTION',
	'TABLE',
	'UL',
]);
const MULTIMEDIA_TAGS = new Set(['AUDIO', 'IMG', 'VIDEO']);
const REFERENCE_TAGS = new Set(['A', 'IFRAME', 'EMBED', 'OBJECT']);
const TEXT_TAGS = new Set([
	'ABBR',
	'ADDRESS',
	'B',
	'BDI',
	'BDO',
	'BLOCKQUOTE',
	'CAPTION',
	'CITE',
	'CODE',
	'DD',
	'DEL',
	'DIV',
	'DFN',
	'DIALOG',
	'DT',
	'EM',
	'FIGCAPTION',
	'H1',
	'H2',
	'H3',
	'H4',
	'H5',
	'H6',
	'I',
	'INS',
	'LABEL',
	'LEGEND',
	'LI',
	'MARK',
	'P',
	'PRE',
	'Q',
	'S',
	'SAMP',
	'SMALL',
	'SPAN',
	'STRONG',
	'SUB',
	'SUMMARY',
	'SUP',
	'TIME',
	'TH',
	'TD',
	'U',
	'VAR',
]);

const toSelector = (tags: Set<string>): string => [...tags].join(',');

// Elements that can be inspected
export const INSPECTABLE_SELECTOR = toSelector(
	REFERENCE_TAGS.union(TEXT_TAGS).union(MULTIMEDIA_TAGS),
);

// Elements that link to other resources, and media elements
export const REFERENCE_SELECTOR = toSelector(REFERENCE_TAGS);
export const MULTIMEDIA_SELECTOR = toSelector(MULTIMEDIA_TAGS);

// Elements that group other content
export const CONTAINER_SELECTOR = toSelector(CONTAINER_TAGS);

// Inspectable elements that don't contain any containers
export const INSPECTABLE_LEAF_SELECTOR = `:is(${INSPECTABLE_SELECTOR}):not(:has(${CONTAINER_SELECTOR}))`;
