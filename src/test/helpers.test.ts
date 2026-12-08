import { describe, expect, it, vi } from 'vitest';
import {
	installFakeResizeObserver,
	mockComputedStyle,
	mockRect,
	rect,
	stubElementsFromPoint,
	stubViewport,
} from './helpers';

const OriginalResizeObserver = globalThis.ResizeObserver;

describe('rect', () => {
	it('derives right and bottom from the position and size', () => {
		const result = rect({ left: 10, top: 20, width: 30, height: 40 });

		expect(result).toMatchObject({ x: 10, y: 20, right: 40, bottom: 60 });
	});
});

describe('mockRect', () => {
	it('returns the given rect from getBoundingClientRect', () => {
		const element = document.createElement('div');

		mockRect(element, { width: 100, height: 50 });

		expect(element.getBoundingClientRect()).toMatchObject({ width: 100, height: 50 });
	});
});

describe('mockComputedStyle', () => {
	it('overrides the given properties and keeps the real values of the others', () => {
		const element = document.createElement('div');
		element.style.color = 'red';
		document.body.append(element);

		mockComputedStyle(() => ({ minWidth: '350px' }));
		const styles = getComputedStyle(element);

		expect(styles.minWidth).toBe('350px');
		expect(styles.color).toBe('red');
	});

	it('returns the real declaration for elements without overrides', () => {
		const element = document.createElement('div');
		document.body.append(element);

		mockComputedStyle(() => undefined);

		expect(getComputedStyle(element).minWidth).toBe('');
	});
});

describe('stubViewport', () => {
	it('sets the viewport size', () => {
		stubViewport(1024, 768);

		expect(document.documentElement.clientWidth).toBe(1024);
		expect(document.documentElement.clientHeight).toBe(768);
	});

	it('restores the size after the previous test', () => {
		expect(document.documentElement.clientWidth).toBe(0);
	});
});

describe('stubElementsFromPoint', () => {
	it('answers hit tests with the given elements', () => {
		const element = document.createElement('div');

		stubElementsFromPoint(() => [element]);

		expect(document.elementFromPoint(1, 2)).toBe(element);
		expect(document.elementsFromPoint(1, 2)).toEqual([element]);
	});

	it('restores hit testing after the previous test', () => {
		expect('elementsFromPoint' in document).toBe(false);
	});
});

describe('installFakeResizeObserver', () => {
	it('calls back with the observed elements when triggered', () => {
		const instances = installFakeResizeObserver();
		const callback = vi.fn();
		const element = document.createElement('div');

		new ResizeObserver(callback).observe(element);
		instances[0]?.trigger();

		expect(callback).toHaveBeenCalledWith([{ target: element }], instances[0]);
	});

	it('restores ResizeObserver after the previous test', () => {
		expect(globalThis.ResizeObserver).toBe(OriginalResizeObserver);
	});
});
