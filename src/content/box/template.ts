import { CSS_CLASS } from '../constants';
import { escapeHtml as escape } from '../functions/html';
import type { MetadataField } from '../types';

// Data Box content: one row per field with a value, links for sources and a format select for colors
export const renderFields = (metadata: MetadataField[]): string => {
	let htmlMetadata = '<form>';

	for(let i = 0; i < metadata.length; i++) {
		const field = metadata[i];

		if (field.value) {
			const value = escape(field.value);

			htmlMetadata+=
				`<div class="${CSS_CLASS.DATA_FIELD}">
					<label for="${field.id}">${escape(field.label)}:</label>` +
					(field.id.indexOf('src') != -1 ?
						`<a href="${value}" target="_blank">${value}</a>` :
						`<span>${value}</span>`
					) +
					(field.id.indexOf('color') != -1?
						`<select class="${CSS_CLASS.COLOR_SELECT}">
							<option value="hex">HEX</option>
							<option value="rgb" selected>RGB</option>
						</select>` :
						''
					) +
				'</div>';
		}
	}

	htmlMetadata+= '</form>';

	return htmlMetadata;
};
