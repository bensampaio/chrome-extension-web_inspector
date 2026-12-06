// Class names added to the page (styled in index.css) and to the Data Box (styled in box/box.css)
export const CSS_CLASS = {
	ELEMENT: 'chrome-extension-wi-element',
	COLOR_SELECT: 'chrome-extension-wi-color_select',
	CLOSE_BUTTON: 'chrome-extension-wi-close_button',
	CONTENT_BOX: 'chrome-extension-wi-content_box',
	DATA_BOX: 'chrome-extension-wi-data_box',
	DATA_FIELD: 'chrome-extension-wi-data_field',
	FIELD_VALUE: 'chrome-extension-wi-field_value',
	FILLER_BOX: 'chrome-extension-wi-filler_box',
	NEW_TAB_ICON: 'chrome-extension-wi-new_tab_icon',
} as const;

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
