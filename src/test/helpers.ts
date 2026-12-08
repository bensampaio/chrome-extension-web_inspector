// Stand-ins for what happy-dom doesn't do: layout, hit testing and resize observation.
// Every helper undoes itself when the current test finishes, so it must be called inside a test
// or a beforeEach.
import type { DetachedWindowAPI } from 'happy-dom';
import { onTestFinished, vi, type Mock, type MockInstance } from 'vitest';

// happy-dom's control API, e.g. happyDOM.settings.device.prefersColorScheme = 'dark'
export const happyDOM = (window as unknown as { happyDOM: DetachedWindowAPI }).happyDOM;

interface RectInit {
	left?: number;
	top?: number;
	width?: number;
	height?: number;
}

// A DOMRect-like object; happy-dom's own rects are always zero-sized
export const rect = ({ left = 0, top = 0, width = 0, height = 0 }: RectInit = {}): DOMRect => ({
	x: left,
	y: top,
	left,
	top,
	width,
	height,
	right: left + width,
	bottom: top + height,
	toJSON() {
		return this;
	},
});

export const mockRect = (element: Element, init: RectInit): MockInstance<() => DOMRect> =>
	vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(rect(init));

type StyleOverrides = Partial<Record<string, string>>;

// Override some computed style properties of some elements, keeping the real values for the rest.
// overrides returns the properties to replace for an element, or undefined for none.
export const mockComputedStyle = (
	overrides: (element: Element) => StyleOverrides | undefined,
): MockInstance<typeof getComputedStyle> => {
	const original = window.getComputedStyle.bind(window);

	return vi
		.spyOn(window, 'getComputedStyle')
		.mockImplementation((element: Element, pseudoElement?: string | null) => {
			const real = original(element, pseudoElement);
			const values = overrides(element);

			if (!values) {
				return real;
			}

			// The real declaration is the receiver: happy-dom's getters read private fields from it
			return new Proxy(real, {
				get: (target, property) =>
					typeof property === 'string' && property in values
						? values[property]
						: Reflect.get(target, property, target),
			});
		});
};

// The viewport size the code reads (documentElement.clientWidth/clientHeight)
export const stubViewport = (width: number, height: number): void => {
	const root = document.documentElement;

	Object.defineProperty(root, 'clientWidth', { configurable: true, get: () => width });
	Object.defineProperty(root, 'clientHeight', { configurable: true, get: () => height });

	onTestFinished(() => {
		// Removing the own properties brings back happy-dom's getters on the prototype
		delete (root as { clientWidth?: number }).clientWidth;
		delete (root as { clientHeight?: number }).clientHeight;
	});
};

interface HitTesting {
	elementFromPoint: Mock<(x: number, y: number) => Element | null>;
	elementsFromPoint: Mock<(x: number, y: number) => Element[]>;
}

// Hit testing: fn returns the elements at a point, topmost first. happy-dom has no
// elementsFromPoint and its elementFromPoint always returns null.
export const stubElementsFromPoint = (fn: (x: number, y: number) => Element[]): HitTesting => {
	const stubs: HitTesting = {
		elementFromPoint: vi.fn((x: number, y: number) => fn(x, y)[0] ?? null),
		elementsFromPoint: vi.fn(fn),
	};

	Object.assign(document, stubs);

	onTestFinished(() => {
		const stubbed = document as unknown as Partial<HitTesting>;
		delete stubbed.elementFromPoint;
		delete stubbed.elementsFromPoint;
	});

	return stubs;
};

// happy-dom's ResizeObserver never calls back. This one calls back when a test triggers it.
export class FakeResizeObserver implements ResizeObserver {
	readonly targets = new Set<Element>();
	readonly #callback: ResizeObserverCallback;

	constructor(callback: ResizeObserverCallback) {
		this.#callback = callback;
	}

	observe = vi.fn((target: Element) => {
		this.targets.add(target);
	});

	unobserve = vi.fn((target: Element) => {
		this.targets.delete(target);
	});

	disconnect = vi.fn(() => {
		this.targets.clear();
	});

	// Report a resize of every observed element
	trigger(): void {
		const entries = [...this.targets].map((target) => ({ target }) as ResizeObserverEntry);
		this.#callback(entries, this);
	}
}

// Replace ResizeObserver for the current test. Returns the instances created, in order.
export const installFakeResizeObserver = (): FakeResizeObserver[] => {
	const instances: FakeResizeObserver[] = [];
	const original = globalThis.ResizeObserver;

	globalThis.ResizeObserver = class extends FakeResizeObserver {
		constructor(callback: ResizeObserverCallback) {
			super(callback);
			instances.push(this);
		}
	};

	onTestFinished(() => {
		globalThis.ResizeObserver = original;
	});

	return instances;
};

// Let pending promise callbacks run. Only works with real timers.
export const flushPromises = (): Promise<void> =>
	new Promise((resolve) => {
		setTimeout(resolve, 0);
	});
