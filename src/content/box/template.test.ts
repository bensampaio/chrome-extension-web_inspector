import { describe, expect, it } from 'vitest';
import type { FieldKind, MetadataField } from '../types';
import { BOX_CLASS } from './constants';
import { renderFields } from './template';

const field = (
	value: MetadataField['value'],
	kind: FieldKind = 'text',
	label = 'Label',
): MetadataField => ({ id: label.toLowerCase(), label, value, kind });

// The dd of the only field rendered
const renderContent = (fields: MetadataField[]): HTMLElement => {
	const list = renderFields(fields);
	const content = list.querySelector<HTMLElement>(`.${BOX_CLASS.FIELD_CONTENT}`);

	if (!content) {
		throw new Error('No field rendered');
	}

	return content;
};

describe('renderFields', () => {
	describe('structure', () => {
		it('renders a description list with a term and value group per field', () => {
			const list = renderFields([field('Arial', 'text', 'Font')]);

			expect(list.tagName).toBe('DL');
			expect(list).toHaveClass(BOX_CLASS.FIELD_LIST);
			const group = list.firstElementChild;
			expect(group?.tagName).toBe('DIV');
			expect(group).toHaveClass(BOX_CLASS.FIELD);
			expect([...(group?.children ?? [])].map((child) => child.tagName)).toEqual(['DT', 'DD']);
			expect(group?.children[0]).toHaveClass(BOX_CLASS.FIELD_LABEL);
			expect(group?.children[0]).toHaveTextContent('Font');
			expect(group?.children[1]).toHaveClass(BOX_CLASS.FIELD_CONTENT);
		});

		it.for([{ value: null }, { value: undefined }, { value: '' }])(
			'skips a field when its value is $value',
			({ value }) => {
				const list = renderFields([field(value)]);

				expect(list.children).toHaveLength(0);
			},
		);

		it('renders a field when its value is "0"', () => {
			const list = renderFields([field('0')]);

			expect(list.children).toHaveLength(1);
			expect(list.querySelector(`.${BOX_CLASS.FIELD_VALUE}`)).toHaveTextContent('0');
		});

		it('keeps the order of the fields when some are skipped', () => {
			const list = renderFields([
				field('1', 'text', 'First'),
				field(null, 'text', 'Skipped'),
				field('2', 'text', 'Second'),
				field('3', 'text', 'Third'),
			]);

			const labels = [...list.querySelectorAll(`.${BOX_CLASS.FIELD_LABEL}`)].map(
				(label) => label.textContent,
			);
			expect(labels).toEqual(['First', 'Second', 'Third']);
		});
	});

	describe('text fields', () => {
		it('renders the value as text when the field is a text field', () => {
			const content = renderContent([field('<b>bold</b>')]);

			const value = content.firstElementChild;
			expect(value?.tagName).toBe('SPAN');
			expect(value).toHaveClass(BOX_CLASS.FIELD_VALUE);
			// Set as text, not parsed as HTML
			expect(value).toHaveTextContent('<b>bold</b>');
			expect(value?.children).toHaveLength(0);
		});
	});

	describe('url fields', () => {
		it('renders a link that opens in a new tab when the url is http', () => {
			const url = 'https://example.com/image.png';

			const content = renderContent([field(url, 'url')]);

			const link = content.querySelector('a');
			expect(link).toHaveClass(BOX_CLASS.FIELD_LINK);
			expect(link).toHaveAttribute('href', url);
			expect(link).toHaveAttribute('target', '_blank');
			expect(link).toHaveAttribute('rel', 'noopener noreferrer');
			expect(link?.firstChild?.textContent).toBe(url);
		});

		it('shows a new tab icon labelled for screen readers inside the link', () => {
			const content = renderContent([field('https://example.com/', 'url')]);

			const icon = content.querySelector<HTMLElement>(`a .${BOX_CLASS.NEW_TAB_ICON}`);
			expect(icon?.tagName).toBe('SPAN');
			expect(icon).toHaveAttribute('role', 'img');
			// happy-dom doesn't reflect ariaLabel to the attribute
			expect(icon?.ariaLabel).toBe('opensInNewTab');
			expect(icon).toHaveTextContent('↗');
		});

		it.for([
			{ url: 'data:image/png;base64,iVBORw0KGgo=' },
			{ url: 'blob:https://example.com/0b1c2d3e-4f50-6172-8394-a5b6c7d8e9f0' },
		])('renders a link when the url is $url', ({ url }) => {
			const content = renderContent([field(url, 'url')]);

			expect(content.querySelector('a')).toHaveAttribute('href', url);
		});

		it.for([
			{ url: 'javascript:alert(1)' },
			{ url: 'mailto:someone@example.com' },
			{ url: 'chrome-extension://abc/page.html' },
			{ url: '/images/photo.png' },
		])('renders plain text and no link when the url is $url', ({ url }) => {
			const content = renderContent([field(url, 'url')]);

			expect(content.querySelector('a[href]')).toBeNull();
			const value = content.firstElementChild;
			expect(value?.tagName).toBe('SPAN');
			expect(value).toHaveClass(BOX_CLASS.FIELD_VALUE);
			expect(value).toHaveTextContent(url);
		});
	});

	describe('color fields', () => {
		it('shows the color in the default format and keeps the raw value when the field is a color', () => {
			const content = renderContent([field('#ff0000', 'color')]);

			const value = content.querySelector<HTMLElement>(`.${BOX_CLASS.FIELD_VALUE}`);
			expect(value?.dataset.color).toBe('#ff0000');
			// Red is 255, 0, 0 in rgb, the default format
			expect(value).toHaveTextContent('rgb(255, 0, 0)');
		});

		it('shows the value unchanged when the color cannot be parsed', () => {
			const content = renderContent([field('not-a-color', 'color')]);

			const value = content.querySelector<HTMLElement>(`.${BOX_CLASS.FIELD_VALUE}`);
			expect(value).toHaveTextContent('not-a-color');
			expect(value?.dataset.color).toBe('not-a-color');
		});

		it('adds a labelled format select after the value when the field is a color', () => {
			const content = renderContent([field('#ff0000', 'color', 'Background')]);

			const select = content.querySelector('select');
			expect(select).toHaveClass(BOX_CLASS.COLOR_SELECT);
			expect(select?.previousElementSibling).toHaveClass(BOX_CLASS.FIELD_VALUE);
			// happy-dom doesn't reflect ariaLabel to the attribute
			expect(select?.ariaLabel).toBe('colorFormatLabel:Background');
		});

		it('offers every color format with the default one selected', () => {
			const content = renderContent([field('#ff0000', 'color')]);

			const options = [...content.querySelectorAll('option')].map((option) => ({
				value: option.value,
				label: option.textContent,
				defaultSelected: option.defaultSelected,
			}));
			expect(options).toEqual([
				{ value: 'hex', label: 'HEX', defaultSelected: false },
				{ value: 'rgb', label: 'RGB', defaultSelected: true },
			]);
		});

		it.for([{ kind: 'text' }, { kind: 'url' }] as const)(
			'adds no format select when the field is a $kind field',
			({ kind }) => {
				const content = renderContent([field('https://example.com/', kind)]);

				expect(content.querySelector('select')).toBeNull();
			},
		);
	});
});
