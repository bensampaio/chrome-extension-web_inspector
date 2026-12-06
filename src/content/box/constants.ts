// Class names of the Data Box elements, styled in box.css. The box lives in a shadow root, so page
// styles can't match them and they don't need a unique prefix.
export const BOX_CLASS = {
	CLOSE_BUTTON: 'close-button',
	CLOSE_ICON: 'close-icon',
	COLOR_SELECT: 'color-select',
	CONTENT_BOX: 'content-box',
	DATA_BOX: 'data-box',
	FIELD: 'field',
	FIELD_CONTENT: 'field-content',
	FIELD_LABEL: 'field-label',
	FIELD_LINK: 'field-link',
	FIELD_LIST: 'field-list',
	FIELD_VALUE: 'field-value',
	FILLER_BOX: 'filler-box',
	NEW_TAB_ICON: 'new-tab-icon',
} as const;
