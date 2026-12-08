import { wcagContrast } from 'culori';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockComputedStyle, mockRect } from '../test/helpers';
import { getCanvasColor, getEffectiveBackground } from './functions/background';
import { BLACK, WHITE } from './functions/contrast';
import { getMetadata } from './metadata';
import type { MetadataField } from './types';

vi.mock('./functions/background', async (importOriginal) => ({
	...(await importOriginal<typeof import('./functions/background')>()),
	getCanvasColor: vi.fn(),
	getEffectiveBackground: vi.fn(),
}));

beforeEach(() => {
	vi.mocked(getCanvasColor).mockReturnValue(WHITE);
	vi.mocked(getEffectiveBackground).mockReturnValue({ color: WHITE, hasImage: false });
});

const ids = (fields: MetadataField[]): string[] => fields.map((field) => field.id);

const byId = (fields: MetadataField[], id: string): MetadataField | undefined =>
	fields.find((field) => field.id === id);

// Value of one field of the element with the given id
const valueOf = (elementId: string, fieldId: string): MetadataField['value'] =>
	byId(getMetadata(document.getElementById(elementId)!), fieldId)?.value;

const TEXT_IDS = [
	'font',
	'font-size',
	'font-weight',
	'font-style',
	'line-height',
	'letter-spacing',
	'text-color',
	'background-color',
	'contrast',
];
const FORM_IDS = ['control-type', 'control-label', 'placeholder', 'control-state', 'control-value'];
const IMAGE_IDS = ['width', 'height', 'intrinsic-size', 'src', 'alt', 'background-image'];
const MEDIA_IDS = ['duration', 'poster', 'captions', 'playback'];
const LINK_IDS = ['link', 'link-new-tab', 'link-download'];

// WCAG ratio against white, truncated to two decimals as the Data Box shows it
const ratioOnWhite = (color: string): string =>
	(Math.floor(wcagContrast(color, 'white') * 100) / 100).toString();

describe('getMetadata', () => {
	describe('field order', () => {
		it('lists visual, link and attribute fields in that order for an image in a link', () => {
			document.body.innerHTML = '<a href="/p" title="Go"><img id="target" alt="A"></a>';

			const fields = getMetadata(document.getElementById('target')!);

			expect(ids(fields)).toEqual([...IMAGE_IDS, ...LINK_IDS, 'title']);
		});

		it('lists text, form, link and attribute fields in that order for a button in a link', () => {
			document.body.innerHTML = '<a href="/p"><button id="target">Go</button></a>';

			const fields = getMetadata(document.getElementById('target')!);

			expect(ids(fields)).toEqual([...TEXT_IDS, ...FORM_IDS, ...LINK_IDS, 'title']);
		});
	});

	describe('text fields', () => {
		it('describes the font and colors when the element has text', () => {
			document.body.innerHTML =
				'<p id="target" style="font-family: Arial; font-size: 16px; font-weight: 400; font-style: italic; line-height: 20px; letter-spacing: 2px; color: rgb(0, 0, 0)">Text</p>';

			const fields = getMetadata(document.getElementById('target')!);

			expect(fields).toEqual([
				{ id: 'font', label: 'fieldFontLabel', value: 'Arial', kind: 'text' },
				{ id: 'font-size', label: 'fieldFSizeLabel', value: '16px', kind: 'text' },
				{ id: 'font-weight', label: 'fieldFontWeightLabel', value: '400', kind: 'text' },
				{ id: 'font-style', label: 'fieldFontStyleLabel', value: 'italic', kind: 'text' },
				{ id: 'line-height', label: 'fieldLineHeightLabel', value: '20px', kind: 'text' },
				{ id: 'letter-spacing', label: 'fieldLetterSpacingLabel', value: '2px', kind: 'text' },
				{ id: 'text-color', label: 'fieldTextColorLabel', value: 'rgb(0, 0, 0)', kind: 'color' },
				// WHITE from the mocked effective background, as toCss writes it
				{
					id: 'background-color',
					label: 'fieldBackgroundColorLabel',
					value: 'rgb(255 255 255 / 1)',
					kind: 'color',
				},
				// Black on white is the maximum ratio, 21:1
				{
					id: 'contrast',
					label: 'fieldContrastLabel',
					value: 'contrastValue:21|contrastAAA',
					kind: 'text',
				},
				{ id: 'title', label: 'fieldTitleLabel', value: null, kind: 'text' },
			]);
		});

		it('leaves out font style and letter spacing when they are normal', () => {
			document.body.innerHTML = '<p id="target">Text</p>';
			// happy-dom drops letter-spacing: normal, so the computed values are mocked
			mockComputedStyle(() => ({ fontStyle: 'normal', letterSpacing: 'normal' }));

			const fields = getMetadata(document.getElementById('target')!);

			expect(byId(fields, 'font-style')?.value).toBeNull();
			expect(byId(fields, 'letter-spacing')?.value).toBeNull();
		});

		it('resolves the background of the element over the canvas color', () => {
			document.body.innerHTML = '<p id="target">Text</p>';
			const target = document.getElementById('target')!;

			getMetadata(target);

			expect(getEffectiveBackground).toHaveBeenCalledWith(target, WHITE);
		});

		it('shows the effective background color and contrasts against it', () => {
			vi.mocked(getEffectiveBackground).mockReturnValue({ color: BLACK, hasImage: false });
			document.body.innerHTML = '<p id="target" style="color: rgb(255, 255, 255)">Text</p>';

			const fields = getMetadata(document.getElementById('target')!);

			expect(byId(fields, 'background-color')?.value).toBe('rgb(0 0 0 / 1)');
			// White on black is 21:1, like black on white
			expect(byId(fields, 'contrast')?.value).toBe('contrastValue:21|contrastAAA');
		});

		it.for([
			{ name: 'whitespace-only text', html: '<p id="target">  \n\t </p>' },
			{ name: 'an image', html: '<img id="target">' },
			{ name: 'a video with text inside', html: '<video id="target">No video</video>' },
			{ name: 'an iframe', html: '<iframe id="target" srcdoc=""></iframe>' },
			{ name: 'a meter', html: '<meter id="target" value="0.5">Half</meter>' },
			{ name: 'a progress bar', html: '<progress id="target" value="1">Done</progress>' },
			{ name: 'a checkbox', html: '<input id="target" type="checkbox">' },
			{ name: 'a radio button', html: '<input id="target" type="radio">' },
			{ name: 'a range', html: '<input id="target" type="range">' },
			{ name: 'a color input', html: '<input id="target" type="color">' },
			{ name: 'an image input', html: '<input id="target" type="image">' },
		])('has no text fields for $name', ({ html }) => {
			document.body.innerHTML = html;

			const fields = getMetadata(document.getElementById('target')!);

			expect(ids(fields)).not.toContain('font');
		});

		it.for([
			{ name: 'a text input', html: '<input id="target">' },
			{ name: 'an email input', html: '<input id="target" type="email">' },
			{ name: 'an empty button', html: '<button id="target"></button>' },
			{ name: 'a select', html: '<select id="target"></select>' },
			{ name: 'a textarea', html: '<textarea id="target"></textarea>' },
			{ name: 'an output', html: '<output id="target"></output>' },
			{ name: 'text nested in an element', html: '<div id="target"><b> </b><i>Hi</i></div>' },
		])('has text fields for $name', ({ html }) => {
			document.body.innerHTML = html;

			const fields = getMetadata(document.getElementById('target')!);

			expect(ids(fields).slice(0, TEXT_IDS.length)).toEqual(TEXT_IDS);
		});
	});

	describe('contrast', () => {
		// Ratios from culori's wcagContrast, truncated. A 50% black is composited over white first,
		// which gives the gray rgb(127.5, 127.5, 127.5).
		it.for([
			{ color: 'black', size: '16px', weight: '400', ratio: '21', level: 'contrastAAA' },
			{
				color: 'rgb(118, 118, 118)',
				size: '16px',
				weight: '400',
				ratio: ratioOnWhite('rgb(118, 118, 118)'),
				level: 'contrastAA',
			},
			{
				color: 'rgb(119, 119, 119)',
				size: '16px',
				weight: '400',
				ratio: ratioOnWhite('rgb(119, 119, 119)'),
				level: 'contrastFail',
			},
			{
				color: 'rgb(119, 119, 119)',
				size: '24px',
				weight: '400',
				ratio: ratioOnWhite('rgb(119, 119, 119)'),
				level: 'contrastAA',
			},
			{
				color: 'rgb(118, 118, 118)',
				size: '24px',
				weight: '400',
				ratio: ratioOnWhite('rgb(118, 118, 118)'),
				level: 'contrastAAA',
			},
			{
				color: 'rgb(119, 119, 119)',
				size: '18.66px',
				weight: '700',
				ratio: ratioOnWhite('rgb(119, 119, 119)'),
				level: 'contrastAA',
			},
			{
				color: 'rgb(119, 119, 119)',
				size: '18.66px',
				weight: '400',
				ratio: ratioOnWhite('rgb(119, 119, 119)'),
				level: 'contrastFail',
			},
			{
				color: 'rgb(119, 119, 119)',
				size: '18px',
				weight: '700',
				ratio: ratioOnWhite('rgb(119, 119, 119)'),
				level: 'contrastFail',
			},
			{
				color: 'rgba(0, 0, 0, 0.5)',
				size: '16px',
				weight: '400',
				ratio: ratioOnWhite('rgb(127.5, 127.5, 127.5)'),
				level: 'contrastFail',
			},
		])(
			'rates $color at $size and weight $weight on white as $ratio, $level',
			({ color, size, weight, ratio, level }) => {
				document.body.innerHTML = `<p id="target" style="color: ${color}; font-size: ${size}; font-weight: ${weight}">Text</p>`;

				const value = valueOf('target', 'contrast');

				expect(value).toBe(`contrastValue:${ratio}|${level}`);
			},
		);

		it('truncates the ratio instead of rounding it when it is just below a minimum', () => {
			// wcagContrast gives 4.478 for this gray on white: rounded it would read 4.48
			document.body.innerHTML = '<p id="target" style="color: rgb(119, 119, 119)">Text</p>';

			const value = valueOf('target', 'contrast');

			expect(value).toBe('contrastValue:4.47|contrastFail');
		});

		it('marks the ratio as approximate when there is a background image', () => {
			vi.mocked(getEffectiveBackground).mockReturnValue({ color: WHITE, hasImage: true });
			document.body.innerHTML = '<p id="target" style="color: black">Text</p>';

			const value = valueOf('target', 'contrast');

			expect(value).toBe('contrastValue:21|contrastAAA contrastApproximate');
		});

		it('has no ratio and no text color when the text is transparent', () => {
			document.body.innerHTML = '<p id="target" style="color: transparent">Text</p>';

			const fields = getMetadata(document.getElementById('target')!);

			expect(byId(fields, 'contrast')?.value).toBeNull();
			expect(byId(fields, 'text-color')?.value).toBe('');
		});
	});

	describe('form fields', () => {
		it('lists the form fields after the text fields for a text input', () => {
			document.body.innerHTML = '<input id="target">';

			const fields = getMetadata(document.getElementById('target')!);

			expect(ids(fields)).toEqual([...TEXT_IDS, ...FORM_IDS, 'title']);
		});

		it.for([
			{ html: '<input id="target">', expected: 'controlText' },
			{ html: '<input id="target" type="email">', expected: 'controlEmail' },
			{ html: '<input id="target" type="datetime-local">', expected: 'controlDateTime' },
			{ html: '<input id="target" type="submit">', expected: 'controlButton' },
			{ html: '<input id="target" type="reset">', expected: 'controlButton' },
			{ html: '<input id="target" type="image">', expected: 'controlButton' },
			{ html: '<input id="target" type="button">', expected: 'controlButton' },
			{ html: '<button id="target"></button>', expected: 'controlButton' },
			{ html: '<input id="target" type="checkbox">', expected: 'controlCheckbox' },
			{ html: '<select id="target"></select>', expected: 'controlSelect' },
			{ html: '<select id="target" multiple></select>', expected: 'controlListBox' },
			{ html: '<textarea id="target"></textarea>', expected: 'controlTextArea' },
			{ html: '<meter id="target"></meter>', expected: 'controlMeter' },
			{ html: '<progress id="target"></progress>', expected: 'controlProgress' },
			{ html: '<output id="target"></output>', expected: 'controlOutput' },
		])('gives $html the type $expected', ({ html, expected }) => {
			document.body.innerHTML = html;

			const value = valueOf('target', 'control-type');

			expect(value).toBe(expected);
		});

		it('gives a select showing several options the list box type', () => {
			document.body.innerHTML = '<select id="target" size="4"></select>';
			// happy-dom doesn't reflect the size attribute
			Object.defineProperty(document.getElementById('target')!, 'size', { value: 4 });

			const value = valueOf('target', 'control-type');

			expect(value).toBe('controlListBox');
		});

		it('gives a select with a size of 1 the dropdown type', () => {
			document.body.innerHTML = '<select id="target"></select>';
			Object.defineProperty(document.getElementById('target')!, 'size', { value: 1 });

			const value = valueOf('target', 'control-type');

			expect(value).toBe('controlSelect');
		});

		it('gives no type for a hidden input', () => {
			document.body.innerHTML = '<input id="target" type="hidden">';

			const value = valueOf('target', 'control-type');

			expect(value).toBeUndefined();
		});

		it('joins the trimmed text of its for and wrapping labels', () => {
			document.body.innerHTML =
				'<label for="target">  First </label><label>Second <input id="target"></label>';

			const value = valueOf('target', 'control-label');

			expect(value).toBe('First, Second');
		});

		it('drops whitespace-only labels', () => {
			document.body.innerHTML =
				'<label for="target">  </label><label for="target">Name</label><input id="target">';

			const value = valueOf('target', 'control-label');

			expect(value).toBe('Name');
		});

		it('uses aria-label when the labels have no text', () => {
			document.body.innerHTML =
				'<label for="target"> </label><input id="target" aria-label="Search">';

			const value = valueOf('target', 'control-label');

			expect(value).toBe('Search');
		});

		it('uses aria-label when the control has no labels list', () => {
			document.body.innerHTML = '<input id="target" type="hidden" aria-label="Token">';
			// Browsers give hidden inputs null labels; happy-dom gives a list
			Object.defineProperty(document.getElementById('target')!, 'labels', { value: null });

			const value = valueOf('target', 'control-label');

			expect(value).toBe('Token');
		});

		it('has no label when there is no label nor aria-label', () => {
			document.body.innerHTML = '<input id="target">';

			const value = valueOf('target', 'control-label');

			expect(value).toBeNull();
		});

		it('shows the placeholder', () => {
			document.body.innerHTML = '<input id="target" placeholder="Your name">';

			const value = valueOf('target', 'placeholder');

			expect(value).toBe('Your name');
		});

		it('lists the state flags in a fixed order whatever the attribute order', () => {
			document.body.innerHTML = '<input id="target" type="checkbox" checked disabled required>';

			const value = valueOf('target', 'control-state');

			expect(value).toBe('stateRequired, stateDisabled, stateChecked');
		});

		it('lists every state flag', () => {
			document.body.innerHTML =
				'<input id="target" type="file" checked multiple readonly disabled required>';

			const value = valueOf('target', 'control-state');

			expect(value).toBe(
				'stateRequired, stateDisabled, stateReadOnly, stateMultiple, stateChecked',
			);
		});

		it.for([
			{ html: '<meter id="target" value="0.5"></meter>', expected: '0.5 / 1' },
			{ html: '<progress id="target" value="3" max="10"></progress>', expected: '3 / 10' },
			{ html: '<output id="target">42</output>', expected: '42' },
		])('shows the value of $html as $expected', ({ html, expected }) => {
			document.body.innerHTML = html;

			const value = valueOf('target', 'control-value');

			expect(value).toBe(expected);
		});

		it.for([
			{ html: '<input id="target" value="secret">' },
			{ html: '<input id="target" type="password" value="secret">' },
			{ html: '<textarea id="target">secret</textarea>' },
		])('never shows the value of $html', ({ html }) => {
			document.body.innerHTML = html;

			const value = valueOf('target', 'control-value');

			expect(value).toBeNull();
		});
	});

	describe('visual fields', () => {
		it('gives the content size of an image', () => {
			document.body.innerHTML =
				'<img id="target" alt="A" style="padding: 10px; border: 1px solid black">';
			mockRect(document.getElementById('target')!, { width: 120, height: 80 });

			const fields = getMetadata(document.getElementById('target')!);

			// 120 - 2 × 10 padding - 2 × 1 border, and 80 - 2 × 10 - 2 × 1
			expect(ids(fields)).toEqual([...IMAGE_IDS, 'title']);
			expect(byId(fields, 'width')?.value).toBe('98px');
			expect(byId(fields, 'height')?.value).toBe('58px');
		});

		it.for([
			{ html: '<img id="target">', expected: 'altMissing' },
			{ html: '<img id="target" alt="">', expected: 'altDecorative' },
			{ html: '<img id="target" alt="   ">', expected: 'altDecorative' },
			{ html: '<img id="target" alt=" A cat ">', expected: 'A cat' },
		])('describes the alt text of $html as $expected', ({ html, expected }) => {
			document.body.innerHTML = html;

			const value = valueOf('target', 'alt');

			expect(value).toBe(expected);
		});

		it('has no alt text for elements other than images', () => {
			document.body.innerHTML = '<canvas id="target" alt="A"></canvas>';

			const value = valueOf('target', 'alt');

			expect(value).toBeNull();
		});

		describe('intrinsic size', () => {
			it('gives the natural size of an image', () => {
				document.body.innerHTML = '<img id="target">';
				Object.defineProperties(document.getElementById('target')!, {
					naturalWidth: { value: 640 },
					naturalHeight: { value: 480 },
				});

				const value = valueOf('target', 'intrinsic-size');

				expect(value).toBe('640 × 480px');
			});

			it('has no size when the image has not loaded', () => {
				document.body.innerHTML = '<img id="target">';
				Object.defineProperties(document.getElementById('target')!, {
					naturalWidth: { value: 0 },
					naturalHeight: { value: 0 },
				});

				const value = valueOf('target', 'intrinsic-size');

				expect(value).toBeNull();
			});

			it('gives the bitmap size of a canvas', () => {
				document.body.innerHTML = '<canvas id="target" width="30" height="20"></canvas>';

				const value = valueOf('target', 'intrinsic-size');

				expect(value).toBe('30 × 20px');
			});

			it('gives the video size of a video', () => {
				document.body.innerHTML = '<video id="target"></video>';
				Object.defineProperties(document.getElementById('target')!, {
					videoWidth: { value: 1920 },
					videoHeight: { value: 1080 },
				});

				const value = valueOf('target', 'intrinsic-size');

				expect(value).toBe('1920 × 1080px');
			});

			it('has no size for embedded content', () => {
				document.body.innerHTML = '<iframe id="target" srcdoc=""></iframe>';

				const value = valueOf('target', 'intrinsic-size');

				expect(value).toBeNull();
			});
		});

		describe('source', () => {
			it('prefers the source the browser loaded', () => {
				document.body.innerHTML = '<img id="target" src="small.png">';
				Object.defineProperty(document.getElementById('target')!, 'currentSrc', {
					value: 'https://cdn.example/large.png',
				});

				const value = valueOf('target', 'src');

				expect(value).toBe('https://cdn.example/large.png');
			});

			it('resolves the src attribute when nothing is loaded', () => {
				document.body.innerHTML = '<img id="target" src="small.png">';
				Object.defineProperty(document.getElementById('target')!, 'currentSrc', { value: '' });

				const value = valueOf('target', 'src');

				expect(value).toBe('http://localhost:3000/small.png');
			});

			it('resolves the first direct source child of a media element', () => {
				document.body.innerHTML =
					'<video id="target"><source src="a.mp4"><source src="b.mp4"></video>';
				Object.defineProperty(document.getElementById('target')!, 'currentSrc', { value: '' });

				const value = valueOf('target', 'src');

				expect(value).toBe('http://localhost:3000/a.mp4');
			});

			it('ignores a nested source element', () => {
				document.body.innerHTML = '<video id="target"><div><source src="nested.mp4"></div></video>';
				Object.defineProperty(document.getElementById('target')!, 'currentSrc', { value: '' });

				const value = valueOf('target', 'src');

				expect(value).toBeUndefined();
			});

			it('resolves the data attribute of an object', () => {
				document.body.innerHTML = '<object id="target" data="doc.pdf"></object>';

				const value = valueOf('target', 'src');

				expect(value).toBe('http://localhost:3000/doc.pdf');
			});

			it('resolves the src attribute of an iframe', () => {
				document.body.innerHTML = '<iframe id="target" src="frame.html" srcdoc=""></iframe>';

				const field = byId(getMetadata(document.getElementById('target')!), 'src');

				expect(field).toEqual({
					id: 'src',
					label: 'fieldSourceLabel',
					value: 'http://localhost:3000/frame.html',
					kind: 'url',
				});
			});
		});

		describe('media', () => {
			it.for([
				{ duration: 75, expected: '1:15' },
				{ duration: 3700, expected: '1:01:40' },
				{ duration: 59.6, expected: '1:00' },
				{ duration: 0, expected: '0:00' },
				{ duration: Number.NaN, expected: null },
				{ duration: Number.POSITIVE_INFINITY, expected: null },
			])('formats a duration of $duration seconds as $expected', ({ duration, expected }) => {
				document.body.innerHTML = '<video id="target"></video>';
				Object.defineProperty(document.getElementById('target')!, 'duration', {
					value: duration,
				});

				const value = valueOf('target', 'duration');

				expect(value).toBe(expected);
			});

			it('resolves the poster', () => {
				document.body.innerHTML = '<video id="target" poster="poster.jpg"></video>';

				const field = byId(getMetadata(document.getElementById('target')!), 'poster');

				expect(field).toEqual({
					id: 'poster',
					label: 'fieldPosterLabel',
					value: 'http://localhost:3000/poster.jpg',
					kind: 'url',
				});
			});

			it('lists caption tracks by label or language, leaving out chapters and metadata', () => {
				document.body.innerHTML = `<video id="target">
					<track kind="subtitles" label="English" srclang="en">
					<track kind="captions" srclang="fr">
					<track kind="chapters" label="Chapters">
					<track kind="metadata" label="Cues">
					<track kind="subtitles">
				</video>`;

				const value = valueOf('target', 'captions');

				expect(value).toBe('English, French');
			});

			// happy-dom ignores the i flag of attribute selectors ([kind="metadata" i] doesn't match
			// kind="METADATA"), which Chrome supports. Not a source bug: remove .fails when happy-dom
			// matches it.
			it.fails('leaves out tracks whose kind is written in uppercase', () => {
				document.body.innerHTML = `<video id="target">
					<track kind="CHAPTERS" label="Chapters">
					<track kind="METADATA" label="Cues">
				</video>`;

				const value = valueOf('target', 'captions');

				expect(value).toBe('');
			});

			it('shows the language code of a track when it is not a valid language', () => {
				document.body.innerHTML = '<video id="target"><track srclang="1"></video>';

				const value = valueOf('target', 'captions');

				expect(value).toBe('1');
			});

			it('lists the playback flags in a fixed order', () => {
				document.body.innerHTML = '<video id="target" controls loop muted autoplay></video>';

				const value = valueOf('target', 'playback');

				expect(value).toBe('playbackAutoplay, playbackMuted, playbackLoop, playbackControls');
			});

			it('gives audio the media fields', () => {
				document.body.innerHTML = '<audio id="target"></audio>';

				const fields = getMetadata(document.getElementById('target')!);

				expect(ids(fields)).toEqual([
					'width',
					'height',
					'intrinsic-size',
					'src',
					'alt',
					...MEDIA_IDS,
					'background-image',
					'title',
				]);
			});
		});

		describe('background image', () => {
			it('gives an element with a background image the visual fields without a source', () => {
				document.body.innerHTML = '<div id="target"></div>';
				mockComputedStyle(() => ({ backgroundImage: 'url("bg.png")' }));

				const fields = getMetadata(document.getElementById('target')!);

				expect(ids(fields)).toEqual([
					'width',
					'height',
					'intrinsic-size',
					'alt',
					'background-image',
					'title',
				]);
				expect(byId(fields, 'background-image')).toEqual({
					id: 'background-image',
					label: 'fieldBackgroundImageLabel',
					value: 'http://localhost:3000/bg.png',
					kind: 'url',
				});
			});

			it.for([
				{ layers: 'url("a.png"), url("b.png")', expected: 'http://localhost:3000/a.png' },
				{
					layers: 'linear-gradient(red, blue), url("b.png")',
					expected: 'http://localhost:3000/b.png',
				},
			])('shows the first url() layer of $layers', ({ layers, expected }) => {
				document.body.innerHTML = '<div id="target"></div>';
				mockComputedStyle(() => ({ backgroundImage: layers }));

				const value = valueOf('target', 'background-image');

				expect(value).toBe(expected);
			});

			it('has no visual fields when the background is only a gradient', () => {
				document.body.innerHTML = '<div id="target"></div>';
				mockComputedStyle(() => ({ backgroundImage: 'linear-gradient(red, blue)' }));

				const fields = getMetadata(document.getElementById('target')!);

				expect(ids(fields)).toEqual(['title']);
			});
		});

		it('gives an SVG the visual fields with no source or intrinsic size', () => {
			document.body.innerHTML = '<svg id="target"></svg>';

			const fields = getMetadata(document.getElementById('target')!);

			expect(ids(fields)).toEqual([...IMAGE_IDS, 'title']);
			expect(byId(fields, 'src')?.value).toBeNull();
			expect(byId(fields, 'intrinsic-size')?.value).toBeNull();
		});
	});

	describe('link fields', () => {
		it('resolves the link an element is inside of', () => {
			document.body.innerHTML = '<a href="/p"><span id="target">Go</span></a>';

			const fields = getMetadata(document.getElementById('target')!);

			expect(byId(fields, 'link')).toEqual({
				id: 'link',
				label: 'fieldLinkLabel',
				value: 'http://localhost:3000/p',
				kind: 'url',
			});
			expect(byId(fields, 'link-new-tab')?.value).toBeNull();
			expect(byId(fields, 'link-download')?.value).toBeNull();
		});

		it('says the link opens in a new tab when its target is _blank in any case', () => {
			document.body.innerHTML = '<a id="target" href="/p" target="_BLANK">Go</a>';

			const value = valueOf('target', 'link-new-tab');

			expect(value).toBe('yes');
		});

		it('does not say the link opens in a new tab for other targets', () => {
			document.body.innerHTML = '<a id="target" href="/p" target="_self">Go</a>';

			const value = valueOf('target', 'link-new-tab');

			expect(value).toBeNull();
		});

		it.for([
			{ html: '<a id="target" href="/f" download>Go</a>', expected: 'yes' },
			{ html: '<a id="target" href="/f" download="f.pdf">Go</a>', expected: 'f.pdf' },
		])('describes the download of $html as $expected', ({ html, expected }) => {
			document.body.innerHTML = html;

			const value = valueOf('target', 'link-download');

			expect(value).toBe(expected);
		});

		it('has no link fields when the anchor has no href', () => {
			document.body.innerHTML = '<a><span id="target">Go</span></a>';

			const fields = getMetadata(document.getElementById('target')!);

			expect(ids(fields)).not.toContain('link');
		});

		it('keeps javascript: links as written', () => {
			document.body.innerHTML = '<a id="target" href="javascript:void(0)">Go</a>';

			const value = valueOf('target', 'link');

			expect(value).toBe('javascript:void(0)');
		});
	});

	describe('attribute fields', () => {
		describe('title', () => {
			it('shows the title attribute', () => {
				document.body.innerHTML = '<span id="target" title="Tooltip">Text</span>';

				const value = valueOf('target', 'title');

				expect(value).toBe('Tooltip');
			});

			it('uses the title child of an SVG', () => {
				document.body.innerHTML = '<svg id="target"><title>Chart</title></svg>';

				const value = valueOf('target', 'title');

				expect(value).toBe('Chart');
			});

			it('prefers the title attribute of an SVG to its title child', () => {
				document.body.innerHTML = '<svg id="target" title="Attribute"><title>Child</title></svg>';

				const value = valueOf('target', 'title');

				expect(value).toBe('Attribute');
			});

			it('ignores a title element nested deeper in an SVG', () => {
				document.body.innerHTML = '<svg id="target"><g><title>Group</title></g></svg>';

				const value = valueOf('target', 'title');

				expect(value).toBeUndefined();
			});

			it('ignores title children of HTML elements', () => {
				document.body.innerHTML = '<span id="target"><title>Not a tooltip</title></span>';

				const value = valueOf('target', 'title');

				expect(value).toBeNull();
			});
		});

		describe('datetime', () => {
			it('shows a date alone as a long date', () => {
				document.body.innerHTML = '<time id="target" datetime="2024-01-05"></time>';

				const value = valueOf('target', 'datetime');

				expect(value).toBe('January 5, 2024');
			});

			it.for([{ datetime: '2024-01-05T10:30' }, { datetime: '2024-01-05 10:30' }])(
				'shows $datetime as a long date with the local time',
				({ datetime }) => {
					document.body.innerHTML = `<time id="target" datetime="${datetime}"></time>`;
					// The English format separates the time and AM with U+202F, so it's built with Intl
					const expected = new Intl.DateTimeFormat('en', {
						dateStyle: 'long',
						timeStyle: 'short',
					}).format(new Date(2024, 0, 5, 10, 30));

					const value = valueOf('target', 'datetime');

					expect(value).toBe(expected);
				},
			);

			it.for([
				{ datetime: 'P2D' },
				{ datetime: '10:30' },
				{ datetime: '2024-01' },
				{ datetime: '2024-13-45T00:00' },
				{ datetime: '2024-02-30' },
				{ datetime: '2023-02-29' },
				{ datetime: '' },
			])('shows "$datetime" as written', ({ datetime }) => {
				document.body.innerHTML = `<time id="target" datetime="${datetime}"></time>`;

				const value = valueOf('target', 'datetime');

				expect(value).toBe(datetime);
			});

			it('has no date when the datetime attribute is missing', () => {
				document.body.innerHTML = '<time id="target">Today</time>';

				const value = valueOf('target', 'datetime');

				expect(value).toBeNull();
			});

			it.for([{ tag: 'time' }, { tag: 'del' }, { tag: 'ins' }])(
				'has a datetime field on $tag',
				({ tag }) => {
					document.body.innerHTML = `<${tag} id="target" datetime="2024-01-05"></${tag}>`;

					const fields = getMetadata(document.getElementById('target')!);

					expect(ids(fields)).toContain('datetime');
				},
			);

			it('has no datetime field on other elements', () => {
				document.body.innerHTML = '<span id="target" datetime="2024-01-05">Text</span>';

				const fields = getMetadata(document.getElementById('target')!);

				expect(ids(fields)).not.toContain('datetime');
			});

			it('formats dates in the browser UI language', async () => {
				vi.mocked(chrome.i18n.getUILanguage).mockReturnValue('fr');
				vi.resetModules();
				const { getMetadata: getFreshMetadata } = await import('./metadata');
				document.body.innerHTML = '<time id="target" datetime="2024-01-05"></time>';

				const fields = getFreshMetadata(document.getElementById('target')!);

				expect(byId(fields, 'datetime')?.value).toBe('5 janvier 2024');
			});
		});

		describe('cite', () => {
			it.for([{ tag: 'q' }, { tag: 'blockquote' }, { tag: 'del' }, { tag: 'ins' }])(
				'resolves the cite attribute of $tag',
				({ tag }) => {
					document.body.innerHTML = `<${tag} id="target" cite="/source">Text</${tag}>`;

					const field = byId(getMetadata(document.getElementById('target')!), 'cite');

					expect(field).toEqual({
						id: 'cite',
						label: 'fieldCiteLabel',
						value: 'http://localhost:3000/source',
						kind: 'url',
					});
				},
			);

			it('has no cite field on other elements', () => {
				document.body.innerHTML = '<span id="target" cite="/source">Text</span>';

				const fields = getMetadata(document.getElementById('target')!);

				expect(ids(fields)).not.toContain('cite');
			});
		});
	});
});
