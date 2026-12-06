// How the Data Box renders a field's value: plain text, a link, or a color with a format select
export type FieldKind = 'text' | 'url' | 'color';

export interface MetadataField {
	id: string;
	label: string;
	value: string | null | undefined;
	kind: FieldKind;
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
