import { CSS_CLASS } from '../constants';
import { createElement } from '../functions/dom';
import { isLinkableURL } from '../functions/url';
import type { MetadataField } from '../types';

const renderValue = (field: MetadataField & { value: string }): HTMLElement => {
	// Only link safe schemes: values come from the page (e.g. a javascript: href)
	if (field.id.includes('src') && isLinkableURL(field.value)) {
		return createElement(
			'a',
			{
				className: CSS_CLASS.FIELD_VALUE,
				href: field.value,
				target: '_blank',
				rel: 'noopener noreferrer',
			},
			field.value,
			// Shows that the link opens a new tab; as an image with a label, screen readers read it out
			// as part of the link's name
			createElement(
				'span',
				{
					className: CSS_CLASS.NEW_TAB_ICON,
					role: 'img',
					ariaLabel: chrome.i18n.getMessage('opensInNewTab'),
				},
				'↗',
			),
		);
	}

	return createElement('span', { className: CSS_CLASS.FIELD_VALUE }, field.value);
};

// Data Box content: a description list with one term/value pair per field with a value,
// links for sources and a format select for colors
export const renderFields = (metadata: MetadataField[]): HTMLDListElement => {
	const list = createElement('dl');

	for (const field of metadata) {
		if (!field.value) {
			continue;
		}

		const value = createElement('dd', {}, renderValue({ ...field, value: field.value }));

		if (field.id.includes('color')) {
			value.append(
				createElement(
					'select',
					{
						className: CSS_CLASS.COLOR_SELECT,
						ariaLabel: chrome.i18n.getMessage('colorFormatLabel', field.label),
					},
					createElement('option', { value: 'hex' }, 'HEX'),
					createElement('option', { value: 'rgb', defaultSelected: true }, 'RGB'),
				),
			);
		}

		// A div may wrap each dt/dd group inside a dl
		list.append(
			createElement(
				'div',
				{ className: CSS_CLASS.DATA_FIELD },
				createElement('dt', {}, field.label),
				value,
			),
		);
	}

	return list;
};
