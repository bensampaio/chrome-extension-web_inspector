import { CSS_CLASS } from '../constants';
import { createElement } from '../functions/dom';
import { isLinkableURL } from '../functions/url';
import type { MetadataField } from '../types';

// Data Box content: one row per field with a value, links for sources and a format select for colors
export const renderFields = (metadata: MetadataField[]): HTMLFormElement => {
	const form = createElement('form');

	for (const field of metadata) {
		if (!field.value) {
			continue;
		}

		const row = createElement(
			'div',
			{ className: CSS_CLASS.DATA_FIELD },
			createElement('label', {}, `${field.label}:`),
			// Only link safe schemes: values come from the page (e.g. a javascript: href)
			field.id.includes('src') && isLinkableURL(field.value)
				? createElement('a', { href: field.value, target: '_blank' }, field.value)
				: createElement('span', {}, field.value),
		);

		if (field.id.includes('color')) {
			row.append(
				createElement(
					'select',
					{ className: CSS_CLASS.COLOR_SELECT },
					createElement('option', { value: 'hex' }, 'HEX'),
					createElement('option', { value: 'rgb', defaultSelected: true }, 'RGB'),
				),
			);
		}

		form.append(row);
	}

	return form;
};
