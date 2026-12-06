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
// Selectors match tags case-insensitively for HTML elements only: SVG ones must be lowercase
const MULTIMEDIA_TAGS = new Set(['AUDIO', 'CANVAS', 'IMG', 'VIDEO', 'svg']);
const EMBEDDED_TAGS = new Set(['EMBED', 'IFRAME', 'OBJECT']);
const FORM_TAGS = new Set(['BUTTON', 'INPUT', 'METER', 'OUTPUT', 'PROGRESS', 'SELECT', 'TEXTAREA']);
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
	'DATA',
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
	'KBD',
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
	new Set(['A']).union(TEXT_TAGS).union(MULTIMEDIA_TAGS).union(EMBEDDED_TAGS).union(FORM_TAGS),
);

// Media elements, elements embedding other documents or plugins, and form controls
export const MULTIMEDIA_SELECTOR = toSelector(MULTIMEDIA_TAGS);
export const EMBEDDED_SELECTOR = toSelector(EMBEDDED_TAGS);
export const FORM_SELECTOR = toSelector(FORM_TAGS);

// Form controls that render text in the page's font (unlike checkboxes, sliders or meters)
export const TEXT_CONTROL_SELECTOR =
	'button, select, textarea, output, input:not([type="checkbox" i], [type="radio" i], [type="range" i], [type="color" i], [type="image" i])';

// Elements that group other content
export const CONTAINER_SELECTOR = toSelector(CONTAINER_TAGS);

// Inspectable elements that don't contain any containers
export const INSPECTABLE_LEAF_SELECTOR = `:is(${INSPECTABLE_SELECTOR}):not(:has(${CONTAINER_SELECTOR}))`;
