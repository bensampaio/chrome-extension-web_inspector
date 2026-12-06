import { MULTIMEDIA_SELECTOR, REFERENCE_SELECTOR } from './constants';
import { parseColor } from './functions/color';
import { getContentSize } from './functions/dom';
import { parseBackgroundImage, parseSourceURL } from './functions/url';
import type { MetadataField } from './types';

const field = (id: string, messageName: string, value: MetadataField['value']): MetadataField => ({
	id,
	label: chrome.i18n.getMessage(messageName),
	value,
});

export const getMetadata = (elementToInspect: Element): MetadataField[] => {
	const styles = getComputedStyle(elementToInspect);
	const backgroundImage = parseBackgroundImage(styles.backgroundImage);
	const href = parseSourceURL(elementToInspect.getAttribute('href'));
	const source = parseSourceURL(
		elementToInspect.getAttribute('src') ||
			elementToInspect.querySelector(':scope > source')?.getAttribute('src'),
	);

	// matches() is case-insensitive for HTML elements, unlike comparing tagName
	const isReference = elementToInspect.matches(REFERENCE_SELECTOR);
	const isMultimedia = elementToInspect.matches(MULTIMEDIA_SELECTOR) || !!backgroundImage;
	const size = isMultimedia ? getContentSize(elementToInspect, styles) : null;

	return [
		...(elementToInspect.textContent
			? [
					field('font', 'fieldFontLabel', styles.fontFamily),
					field('fsize', 'fieldFSizeLabel', styles.fontSize),
					field('text-color', 'fieldTextColorLabel', parseColor(styles.color)),
					field(
						'background-color',
						'fieldBackgroundColorLabel',
						parseColor(styles.backgroundColor),
					),
				]
			: []),

		...(isReference
			? [
					field('ref-src', 'fieldSourceLabel', href || source),
					field('lang', 'fieldLangLabel', elementToInspect.getAttribute('hreflang')),
				]
			: []),

		...(size
			? [
					field('width', 'fieldWidthLabel', `${Math.round(size.width)}px`),
					field('height', 'fieldHeightLabel', `${Math.round(size.height)}px`),
					field('src', 'fieldSourceLabel', source),
					field('desc', 'fieldDescLabel', elementToInspect.getAttribute('alt')),
					field('image-src', 'fieldBackgroundImageLabel', backgroundImage),
				]
			: []),
	];
};
