import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showBox } from './box';
import { ELEMENT_CLASS } from './constants';
import { startTracking, stopTracking } from './elements';

vi.mock('./box', () => ({ showBox: vi.fn() }));

const byId = (id: string): HTMLElement => {
	const element = document.getElementById(id);

	if (!element) {
		throw new Error(`No element with id ${id}`);
	}

	return element;
};

const marked = (): Element[] => [...document.getElementsByClassName(ELEMENT_CLASS)];

// Dispatch a cancelable, bubbling event and return it, to check defaultPrevented
const pointer = (target: Element, type: string, init: PointerEventInit = {}): PointerEvent => {
	const event = new PointerEvent(type, { bubbles: true, cancelable: true, ...init });
	target.dispatchEvent(event);
	return event;
};

const mouse = (target: Element, type: string): MouseEvent => {
	const event = new MouseEvent(type, { bubbles: true, cancelable: true });
	target.dispatchEvent(event);
	return event;
};

let controller: AbortController;

beforeEach(() => {
	document.body.innerHTML = `
		<main id="main">
			<p id="p">Text <span id="s">inner</span></p>
			<h1 id="h"><x-icon id="x">*</x-icon></h1>
			<div id="d"><section id="section"><p id="dp">Nested</p></section></div>
			<a id="a" href="#"><img id="img" alt=""></a>
			<label id="label">Name <input id="input"></label>
			<button id="button"><span id="bs">Go</span></button>
			<button id="bd"><div id="bdiv">Go</div></button>
			<select id="select"><option>One</option></select>
		</main>
	`;
	document.body.append(document.createElement('chrome-extension-wi-box'));

	controller = new AbortController();
	startTracking(controller.signal);
});

afterEach(() => {
	controller.abort();
	stopTracking();
});

const host = (): Element => {
	const element = document.querySelector('chrome-extension-wi-box');

	if (!element) {
		throw new Error('No box host');
	}

	return element;
};

describe('pointerover', () => {
	it('marks the inspectable element under the pointer', () => {
		const span = byId('s');

		pointer(span, 'pointerover');

		expect(marked()).toEqual([span]);
	});

	it('moves the mark when the pointer enters another element', () => {
		pointer(byId('s'), 'pointerover');

		pointer(byId('img'), 'pointerover');

		expect(marked()).toEqual([byId('img')]);
	});

	it('marks the nearest inspectable ancestor when the target is not inspectable', () => {
		pointer(byId('x'), 'pointerover');

		expect(marked()).toEqual([byId('h')]);
	});

	it.for([{ target: 'd' }, { target: 'section' }, { target: 'main' }, { target: 'host' }])(
		'marks nothing and clears the previous mark when over $target',
		({ target }) => {
			pointer(byId('s'), 'pointerover');

			pointer(target === 'host' ? host() : byId(target), 'pointerover');

			expect(marked()).toEqual([]);
		},
	);

	it('clears the mark when the target is not an element', () => {
		pointer(byId('s'), 'pointerover');

		document.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));

		expect(marked()).toEqual([]);
	});

	it('keeps the mark when the same element is entered again', () => {
		const span = byId('s');
		pointer(span, 'pointerover');

		pointer(span, 'pointerover');

		expect(marked()).toEqual([span]);
	});
});

describe('pointerout', () => {
	it('removes the mark when the pointer leaves the window', () => {
		const span = byId('s');
		pointer(span, 'pointerover');

		pointer(span, 'pointerout', { relatedTarget: null });

		expect(marked()).toEqual([]);
	});

	it('keeps the mark when the pointer moves to another element', () => {
		const span = byId('s');
		pointer(span, 'pointerover');

		pointer(span, 'pointerout', { relatedTarget: byId('p') });

		expect(marked()).toEqual([span]);
	});
});

describe('click', () => {
	it('is prevented and shows the box when on an inspectable element', () => {
		const img = byId('img');

		const event = mouse(img, 'click');

		expect(event.defaultPrevented).toBe(true);
		expect(showBox).toHaveBeenCalledExactlyOnceWith(img);
	});

	it('does not reach the page listeners when on an inspectable element', () => {
		const pageListener = vi.fn();
		document.body.addEventListener('click', pageListener);

		mouse(byId('s'), 'click');

		expect(pageListener).not.toHaveBeenCalled();
	});

	it('shows the box for the nearest inspectable ancestor when the target is not inspectable', () => {
		mouse(byId('x'), 'click');

		expect(showBox).toHaveBeenCalledExactlyOnceWith(byId('h'));
	});

	it('is left to the page when on an element that is not inspectable', () => {
		const pageListener = vi.fn();
		document.body.addEventListener('click', pageListener);

		const event = mouse(byId('section'), 'click');

		expect(event.defaultPrevented).toBe(false);
		expect(showBox).not.toHaveBeenCalled();
		expect(pageListener).toHaveBeenCalledOnce();
	});
});

describe('mousedown', () => {
	it.for([
		{ target: 'input' },
		{ target: 'button' },
		{ target: 'select' },
		{ target: 'bs' },
		{ target: 'bdiv' },
	])('is prevented when on form control element #$target', ({ target }) => {
		const event = mouse(byId(target), 'mousedown');

		expect(event.defaultPrevented).toBe(true);
	});

	it.for([{ target: 'p' }, { target: 'label' }, { target: 'section' }])(
		'is not prevented when on #$target, outside form controls',
		({ target }) => {
			const event = mouse(byId(target), 'mousedown');

			expect(event.defaultPrevented).toBe(false);
		},
	);
});

describe('startTracking', () => {
	it('stops handling events when the signal aborts', () => {
		controller.abort();

		pointer(byId('s'), 'pointerover');
		const click = mouse(byId('s'), 'click');
		const mousedown = mouse(byId('input'), 'mousedown');

		expect(marked()).toEqual([]);
		expect(click.defaultPrevented).toBe(false);
		expect(showBox).not.toHaveBeenCalled();
		expect(mousedown.defaultPrevented).toBe(false);
	});
});

describe('stopTracking', () => {
	it('removes the mark when an element is marked', () => {
		pointer(byId('s'), 'pointerover');

		stopTracking();

		expect(marked()).toEqual([]);
	});
});
