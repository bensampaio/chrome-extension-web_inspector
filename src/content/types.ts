export interface MetadataField {
	id: string;
	label: string;
	value: string | null | undefined;
}

// Inline styles set by setStyles (functions/dom.ts); numbers are converted to pixels
export type StyleProperty =
	| 'top'
	| 'bottom'
	| 'left'
	| 'right'
	| 'width'
	| 'height'
	| 'display'
	| 'paddingTop'
	| 'paddingBottom'
	| 'marginTop'
	| 'marginBottom';
export type StyleMap = Partial<Record<StyleProperty, string | number>>;
