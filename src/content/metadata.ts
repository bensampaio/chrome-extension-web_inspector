import { MULTIMEDIA_TAGS, REFERENCE_TAGS } from './constants';
import { parseColor } from './functions/color';
import { getContentSize } from './functions/dom';
import { parseBackgroundImage, parseSourceURL } from './functions/url';
import type { MetadataField } from './types';

export const getMetadata = (elementToInspect: Element): MetadataField[] => {
	const textMetadata: MetadataField[] = [];
	const refMetadata: MetadataField[] = [];
	const multimediaMetadata: MetadataField[] = [];

	const styles = getComputedStyle(elementToInspect);
	const tagName = elementToInspect.tagName;
	const text = elementToInspect.textContent;
	const textColor = parseColor(styles.color);
	const backgroundColor = parseColor(styles.backgroundColor);
	const backgroundImage = parseBackgroundImage(styles.backgroundImage);
	const href = parseSourceURL(elementToInspect.getAttribute('href'));
	const source = parseSourceURL(
		elementToInspect.getAttribute('src') ||
			elementToInspect.querySelector(':scope > source')?.getAttribute('src'),
	);

	// Set Text Metadata
	if (text) {
		textMetadata.push(
			{ id: 'font', label: chrome.i18n.getMessage('fieldFontLabel'), value: styles.fontFamily },
			{ id: 'fsize', label: chrome.i18n.getMessage('fieldFSizeLabel'), value: styles.fontSize },
			{ id: 'text-color', label: chrome.i18n.getMessage('fieldTextColorLabel'), value: textColor },
			{
				id: 'background-color',
				label: chrome.i18n.getMessage('fieldBackgroundColorLabel'),
				value: backgroundColor,
			},
		);
	}

	// Set Reference Metadata
	if (REFERENCE_TAGS.includes(tagName)) {
		refMetadata.push(
			{ id: 'src', label: chrome.i18n.getMessage('fieldSourceLabel'), value: href || source },
			{
				id: 'lang',
				label: chrome.i18n.getMessage('fieldLangLabel'),
				value: elementToInspect.getAttribute('hreflang'),
			},
		);
	}

	// Set Multimedia Metadata
	if (MULTIMEDIA_TAGS.includes(tagName) || backgroundImage) {
		const size = getContentSize(elementToInspect, styles);

		multimediaMetadata.push(
			{ id: 'width', label: chrome.i18n.getMessage('fieldWidthLabel'), value: size.width + 'px' },
			{
				id: 'height',
				label: chrome.i18n.getMessage('fieldHeightLabel'),
				value: size.height + 'px',
			},
			{ id: 'src', label: chrome.i18n.getMessage('fieldSourceLabel'), value: source },
			{
				id: 'desc',
				label: chrome.i18n.getMessage('fieldDescLabel'),
				value: elementToInspect.getAttribute('alt'),
			},
			{
				id: 'image-src',
				label: chrome.i18n.getMessage('fieldBackgroundImageLabel'),
				value: backgroundImage,
			},
		);
	}

	return [...textMetadata, ...refMetadata, ...multimediaMetadata];
};
