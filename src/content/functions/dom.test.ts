import { describe, expect, it } from 'vitest';
import { mockRect } from '../../test/helpers';
import { createElement, getContentSize, isElement, setStyles } from './dom';

// getContentSize only reads a few properties; a plain object stands in for a computed style
const styles = (values: Record<string, string>): CSSStyleDeclaration =>
	values as unknown as CSSStyleDeclaration;

describe('isElement', () => {
	it.for([
		{ name: 'a div', target: () => document.createElement('div') },
		{ name: 'an svg', target: () => document.createElementNS('http://www.w3.org/2000/svg', 'svg') },
		{
			name: 'an element from another document',
			target: () => document.implementation.createHTMLDocument('').createElement('p'),
		},
		{
			name: 'an object with nodeType 1',
			target: () => ({ nodeType: 1 }) as unknown as EventTarget,
		},
	])('is true for $name', ({ target }) => {
		const result = isElement(target());

		expect(result).toBe(true);
	});

	it.for([
		{ name: 'a text node', target: () => document.createTextNode('a') },
		{ name: 'a comment', target: () => document.createComment('a') },
		{ name: 'the document', target: () => document },
		{ name: 'the window', target: () => window },
		{ name: 'null', target: () => null },
		{ name: 'a plain EventTarget', target: () => new EventTarget() },
	])('is false for $name', ({ target }) => {
		const result = isElement(target());

		expect(result).toBe(false);
	});
});

describe('createElement', () => {
	it('creates an element of the given tag with the given properties', () => {
		const result = createElement('a', { id: 'link', href: 'https://example.com/' });

		expect(result.tagName).toBe('A');
		expect(result.id).toBe('link');
		expect(result.href).toBe('https://example.com/');
	});

	it('appends children in order, turning strings into text nodes', () => {
		const span = document.createElement('span');

		const result = createElement('p', {}, 'x', span, 'y');

		expect([...result.childNodes].map((node) => node.nodeName)).toEqual(['#text', 'SPAN', '#text']);
		expect(result.childNodes[1]).toBe(span);
		expect(result.textContent).toBe('xy');
	});

	it('appends children after setting properties', () => {
		const result = createElement('div', { textContent: 'a' }, 'b');

		expect(result.textContent).toBe('ab');
	});

	it('creates an empty element when there are no properties or children', () => {
		const result = createElement('div');

		expect(result.attributes).toHaveLength(0);
		expect(result.childNodes).toHaveLength(0);
	});
});

describe('setStyles', () => {
	it('adds px to numbers', () => {
		const element = document.createElement('div');

		setStyles(element, { top: 12, left: 0 });

		expect(element.style.getPropertyValue('top')).toBe('12px');
		expect(element.style.getPropertyValue('left')).toBe('0px');
	});

	it('passes strings through', () => {
		const element = document.createElement('div');

		setStyles(element, { width: '50%', display: 'none' });

		expect(element.style.getPropertyValue('width')).toBe('50%');
		expect(element.style.getPropertyValue('display')).toBe('none');
	});

	it('skips undefined values', () => {
		const element = document.createElement('div');
		element.style.height = '10px';

		setStyles(element, { height: undefined, width: 5 });

		expect(element.style.getPropertyValue('height')).toBe('10px');
		expect(element.style.getPropertyValue('width')).toBe('5px');
	});

	it('converts camelCase names to CSS names', () => {
		const element = document.createElement('div');

		setStyles(element, { paddingTop: 4, marginBottom: '1em' });

		expect(element.style.getPropertyValue('padding-top')).toBe('4px');
		expect(element.style.getPropertyValue('margin-bottom')).toBe('1em');
	});

	it('converts the same name again when it is set a second time', () => {
		const element = document.createElement('div');
		setStyles(element, { paddingBottom: 1 });

		setStyles(element, { paddingBottom: 2 });

		expect(element.style.getPropertyValue('padding-bottom')).toBe('2px');
	});
});

describe('getContentSize', () => {
	it('subtracts padding and borders from the border-box size', () => {
		const element = document.createElement('div');
		mockRect(element, { width: 100, height: 50 });
		// Width: 100 - (10 + 5 + 1 + 2) = 82. Height: 50 - (3 + 4 + 0.5 + 0, 'auto' counts as 0) = 42.5
		const computed = styles({
			paddingLeft: '10px',
			paddingRight: '5px',
			borderLeftWidth: '1px',
			borderRightWidth: '2px',
			paddingTop: '3px',
			paddingBottom: '4px',
			borderTopWidth: '0.5px',
			borderBottomWidth: 'auto',
		});

		const result = getContentSize(element, computed);

		expect(result).toEqual({ width: 82, height: 42.5 });
	});

	it('returns the full rect size when padding and borders are empty', () => {
		const element = document.createElement('div');
		mockRect(element, { width: 100, height: 50 });
		const computed = styles({
			paddingLeft: '',
			paddingRight: '',
			borderLeftWidth: '',
			borderRightWidth: '',
			paddingTop: '',
			paddingBottom: '',
			borderTopWidth: '',
			borderBottomWidth: '',
		});

		const result = getContentSize(element, computed);

		expect(result).toEqual({ width: 100, height: 50 });
	});
});
