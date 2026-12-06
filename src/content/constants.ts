// Class names added to the page and to the Data Box (styled in index.css)
export const CSS_CLASS = {
	ELEMENT: 'chrome-extension-wi-element',
	COLOR_SELECT: 'chrome-extension-wi-color_select',
	CLOSE_BUTTON: 'chrome-extension-wi-close_button',
	CONTENT_BOX: 'chrome-extension-wi-content_box',
	DATA_BOX: 'chrome-extension-wi-data_box',
	DATA_FIELD: 'chrome-extension-wi-data_field',
	FILLER_BOX: 'chrome-extension-wi-filler_box',
} as const;

export const CONTAINER_TAGS = [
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
];
export const MULTIMEDIA_TAGS = ['AUDIO', 'IMG', 'VIDEO'];
export const REFERENCE_TAGS = ['A', 'IFRAME', 'EMBED', 'OBJECT'];
export const TEXT_TAGS = [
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
];

// Elements that can be inspected
export const INSPECTABLE_SELECTOR =
	REFERENCE_TAGS.join(',') + ',' + TEXT_TAGS.join(',') + ',' + MULTIMEDIA_TAGS.join(',');

// Elements that group other content
export const CONTAINER_SELECTOR = CONTAINER_TAGS.join(',');

// Elements that don't contain any containers
export const WITHOUT_CONTAINERS_SELECTOR = ':not(:has(' + CONTAINER_SELECTOR + '))';
