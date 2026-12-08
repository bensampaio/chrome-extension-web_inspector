import { describe, expect, it } from 'vitest';
import { computeBoxLayout, getBoxWidth, type BoxLayoutInput } from './layout';

// A 50×20 element near the top left of a 1024×768 viewport, with a 350px box, a 10px border and
// 200px of data
const input = (
	overrides: Partial<Omit<BoxLayoutInput, 'elementRect'>> & {
		elementRect?: Partial<BoxLayoutInput['elementRect']>;
	} = {},
): BoxLayoutInput => ({
	scrollX: 0,
	scrollY: 0,
	viewportWidth: 1024,
	viewportHeight: 768,
	boxWidth: 350,
	boxBorder: 10,
	dataHeight: 200,
	...overrides,
	elementRect: {
		top: 100,
		bottom: 120,
		left: 100,
		width: 50,
		height: 20,
		...overrides.elementRect,
	},
});

describe('getBoxWidth', () => {
	it.for([
		{ minWidth: 350, elementWidth: 100, expected: 350 },
		{ minWidth: 350, elementWidth: 500, expected: 500 },
	])(
		'returns $expected when the min width is $minWidth and the element is $elementWidth wide',
		({ minWidth, elementWidth, expected }) => {
			const width = getBoxWidth(minWidth, elementWidth);

			expect(width).toBe(expected);
		},
	);
});

describe('computeBoxLayout', () => {
	it('opens down and to the right of the element when there is room', () => {
		const layout = computeBoxLayout(input());

		expect(layout).toEqual({
			// One border above and to the left of the element: 100 - 10
			contentBox: { left: 90, top: 90 },
			// Half the border as padding, then the element's height as margin
			dataBox: { paddingTop: 5, paddingBottom: 0, marginTop: 20, marginBottom: 0 },
			// Fills the 350 - 50 = 300px the box sticks out to the right of the element
			fillerBox: {
				left: 'initial',
				right: 0,
				top: 0,
				bottom: 'initial',
				width: 300,
				height: 20,
				display: 'block',
			},
			closeButtonSide: 'right',
		});
	});

	describe('horizontal alignment', () => {
		// The box spans left + 350 + 10, which overflows 1024 from left 665 on
		it.for([
			{ left: 664, side: 'right' },
			{ left: 665, side: 'left' },
		])('puts the close button on the $side when the element is at left $left', ({ left, side }) => {
			const layout = computeBoxLayout(input({ elementRect: { left } }));

			expect(layout.closeButtonSide).toBe(side);
		});

		it('aligns the box to the element right edge when it overflows the viewport', () => {
			const layout = computeBoxLayout(input({ elementRect: { left: 665 } }));

			// Element right edge 665 + 50 = 715, minus the box width 350 and the border 10
			expect(layout.contentBox.left).toBe(355);
			expect(layout.fillerBox).toMatchObject({ left: 0, right: 'initial' });
			expect(layout.closeButtonSide).toBe('left');
		});
	});

	describe('vertical direction', () => {
		// The data fits below while bottom + 200 + 10 <= 768, that is up to bottom 558
		it.for([
			{ bottom: 558, top: 538, contentTop: 528 },
			{ bottom: 559, top: 539, contentTop: 329 },
		])(
			'places the box at top $contentTop when the element bottom is $bottom',
			({ bottom, top, contentTop }) => {
				const layout = computeBoxLayout(input({ elementRect: { top, bottom } }));

				// Down: top - 10; up: top - 10 - 200
				expect(layout.contentBox.top).toBe(contentTop);
			},
		);

		it('opens upwards when the data fits above but not below the element', () => {
			const layout = computeBoxLayout(input({ elementRect: { top: 700, bottom: 720 } }));

			// 700 - 10 - 200
			expect(layout.contentBox.top).toBe(490);
			expect(layout.dataBox).toEqual({
				paddingTop: 0,
				paddingBottom: 5,
				marginTop: 0,
				marginBottom: 20,
			});
			expect(layout.fillerBox).toMatchObject({ top: 'initial', bottom: 0 });
		});

		it('opens down when the data fits neither above nor below the element', () => {
			// 100 - 210 < 0 above, 120 + 210 > 300 below
			const layout = computeBoxLayout(input({ viewportHeight: 300 }));

			expect(layout.contentBox.top).toBe(90);
			expect(layout.dataBox).toMatchObject({ paddingTop: 5, marginTop: 20 });
			expect(layout.fillerBox).toMatchObject({ top: 0, bottom: 'initial' });
		});
	});

	describe('scrolling', () => {
		it('positions the box in page coordinates when the page is scrolled', () => {
			const layout = computeBoxLayout(input({ scrollX: 30, scrollY: 500 }));

			// 100 + 30 - 10 and 100 + 500 - 10
			expect(layout.contentBox).toEqual({ left: 120, top: 590 });
		});

		it('decides the side and direction in viewport coordinates when the page is scrolled', () => {
			// Scrolled page coordinates (left 1100, bottom 1120) would overflow the viewport on both
			// axes, but the viewport coordinates fit
			const layout = computeBoxLayout(input({ scrollX: 1000, scrollY: 1000 }));

			expect(layout.closeButtonSide).toBe('right');
			expect(layout.contentBox).toEqual({ left: 1090, top: 1090 });
			expect(layout.dataBox).toMatchObject({ paddingTop: 5, marginTop: 20 });
		});
	});

	describe('filler box', () => {
		it.for([{ width: 350 }, { width: 400 }])(
			'hides the filler when the element is $width wide, at least as wide as the box',
			({ width }) => {
				const layout = computeBoxLayout(input({ elementRect: { width } }));

				expect(layout.fillerBox.display).toBe('none');
				expect(layout.fillerBox).not.toHaveProperty('width');
				expect(layout.fillerBox).not.toHaveProperty('height');
			},
		);
	});
});
