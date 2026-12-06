import { COLOR_FORMATS, DEFAULT_COLOR_FORMAT, formatColor } from '../functions/color';
import { createElement } from '../functions/dom';
import { isLinkableURL } from '../functions/url';
import type { MetadataField } from '../types';
import { BOX_CLASS } from './constants';

const renderValue = (field: MetadataField & { value: string }): HTMLElement => {
	// Only link safe schemes: values come from the page (e.g. a javascript: href)
	if (field.id.includes('src') && isLinkableURL(field.value)) {
		return createElement(
			'a',
			{
				className: BOX_CLASS.FIELD_LINK,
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
					className: BOX_CLASS.NEW_TAB_ICON,
					role: 'img',
					ariaLabel: chrome.i18n.getMessage('opensInNewTab'),
				},
				'↗',
			),
		);
	}

	// Colors keep their computed value, which the color select formats
	if (field.id.includes('color')) {
		const value = createElement(
			'span',
			{ className: BOX_CLASS.FIELD_VALUE },
			formatColor(field.value, DEFAULT_COLOR_FORMAT),
		);
		value.dataset.color = field.value;
		return value;
	}

	return createElement('span', { className: BOX_CLASS.FIELD_VALUE }, field.value);
};

// Data Box content: a description list with one term/value pair per field with a value,
// links for sources and a format select for colors
export const renderFields = (metadata: MetadataField[]): HTMLDListElement => {
	const list = createElement('dl', { className: BOX_CLASS.FIELD_LIST });

	for (const field of metadata) {
		if (!field.value) {
			continue;
		}

		const value = createElement(
			'dd',
			{ className: BOX_CLASS.FIELD_CONTENT },
			renderValue({ ...field, value: field.value }),
		);

		if (field.id.includes('color')) {
			value.append(
				createElement(
					'select',
					{
						className: BOX_CLASS.COLOR_SELECT,
						ariaLabel: chrome.i18n.getMessage('colorFormatLabel', field.label),
					},
					...COLOR_FORMATS.map(({ id, label }) =>
						createElement(
							'option',
							{ value: id, defaultSelected: id === DEFAULT_COLOR_FORMAT },
							label,
						),
					),
				),
			);
		}

		// A div may wrap each dt/dd group inside a dl
		list.append(
			createElement(
				'div',
				{ className: BOX_CLASS.FIELD },
				createElement('dt', { className: BOX_CLASS.FIELD_LABEL }, field.label),
				value,
			),
		);
	}

	return list;
};
