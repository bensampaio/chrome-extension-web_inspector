import {
	EMBEDDED_SELECTOR,
	FORM_SELECTOR,
	MULTIMEDIA_SELECTOR,
	TEXT_CONTROL_SELECTOR,
} from './constants';
import {
	getCanvasColor,
	getEffectiveBackground,
	type EffectiveBackground,
} from './functions/background';
import { parseColor } from './functions/color';
import { composite, contrast, toCss, toRgba } from './functions/contrast';
import { getContentSize } from './functions/dom';
import { parseBackgroundImage, parseSourceURL } from './functions/url';
import type { FieldKind, MetadataField } from './types';

type Value = MetadataField['value'];

// WCAG 2 text contrast minimums (1.4.3 and 1.4.6); large text is 24px, or 18.66px (14pt) when bold
const CONTRAST_MINIMUMS = { normal: { aa: 4.5, aaa: 7 }, large: { aa: 3, aaa: 4.5 } };
const LARGE_TEXT_SIZE = 24;
const LARGE_BOLD_TEXT_SIZE = 18.66;
const BOLD_WEIGHT = 700;

// Page elements share this script's window (no frames are inspected), so instanceof is reliable

const message = (name: string, substitutions?: string | string[]): string =>
	chrome.i18n.getMessage(name, substitutions);

const field = (
	id: string,
	messageName: string,
	value: Value,
	kind: FieldKind = 'text',
): MetadataField => ({ id, label: message(messageName), value, kind });

const urlField = (id: string, messageName: string, value: Value): MetadataField =>
	field(id, messageName, parseSourceURL(value), 'url');

// Describe the boolean attributes the element has, e.g. "Plays automatically, Muted"
const listFlags = (element: Element, flags: Record<string, string>): string =>
	Object.entries(flags)
		.filter(([attribute]) => element.hasAttribute(attribute))
		.map(([, messageName]) => message(messageName))
		.join(', ');

const PLAYBACK_FLAGS = {
	autoplay: 'playbackAutoplay',
	muted: 'playbackMuted',
	loop: 'playbackLoop',
	controls: 'playbackControls',
};

const STATE_FLAGS = {
	required: 'stateRequired',
	disabled: 'stateDisabled',
	readonly: 'stateReadOnly',
	multiple: 'stateMultiple',
	checked: 'stateChecked',
};

// Plain names for kinds of form controls, by input type or tag name. Unlisted input types (and
// hidden ones, which can't be clicked) show no type.
const CONTROL_TYPES: Record<string, string> = {
	button: 'controlButton',
	checkbox: 'controlCheckbox',
	color: 'controlColor',
	date: 'controlDate',
	'datetime-local': 'controlDateTime',
	email: 'controlEmail',
	file: 'controlFile',
	image: 'controlButton',
	listbox: 'controlListBox',
	meter: 'controlMeter',
	month: 'controlMonth',
	number: 'controlNumber',
	output: 'controlOutput',
	password: 'controlPassword',
	progress: 'controlProgress',
	radio: 'controlRadio',
	range: 'controlRange',
	reset: 'controlButton',
	search: 'controlSearch',
	select: 'controlSelect',
	submit: 'controlButton',
	tel: 'controlTel',
	text: 'controlText',
	textarea: 'controlTextArea',
	time: 'controlTime',
	url: 'controlUrl',
	week: 'controlWeek',
};

// Elements whose content is media or embedded, and those that don't show their text content
const VISUAL_SELECTOR = `${MULTIMEDIA_SELECTOR}, ${EMBEDDED_SELECTOR}`;
const NON_TEXT_SELECTOR = `${VISUAL_SELECTOR}, ${FORM_SELECTOR}`;

const uiLanguage = chrome.i18n.getUILanguage();

// Intl formatters are costly to create and most boxes need none: each is created on first use
const lazy = <T>(create: () => T): (() => T) => {
	let value: T | undefined;
	return () => (value ??= create());
};

const getLanguageNames = lazy(() => new Intl.DisplayNames(uiLanguage, { type: 'language' }));
const getDateFormat = lazy(() => new Intl.DateTimeFormat(uiLanguage, { dateStyle: 'long' }));
const getDateTimeFormat = lazy(
	() => new Intl.DateTimeFormat(uiLanguage, { dateStyle: 'long', timeStyle: 'short' }),
);

// Language code to its name in the user's language, e.g. "fr" -> "French"
const getLanguageName = (code: string): string => {
	try {
		return getLanguageNames().of(code) ?? code;
	} catch {
		return code;
	}
};

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

// A machine-readable date (time, del and ins datetime attribute) as a readable one in the user's
// language. Other formats (durations, months, times alone) are shown as written.
const formatDateTime = (value: string | null): string | null => {
	if (!value) {
		return value;
	}

	const dateOnly = value.match(DATE_ONLY);

	if (dateOnly) {
		// Built from its parts: Date.parse() reads a date alone as UTC, which can shift the day
		const [, year = 0, month = 1, day = 1] = dateOnly.map(Number);
		const date = new Date(year, month - 1, day);

		// Impossible dates (e.g. 2024-02-30) would roll over into the next month
		if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
			return value;
		}

		return getDateFormat().format(date);
	}

	const timestamp = /^\d{4}-\d{2}-\d{2}[T ]/.test(value) ? Date.parse(value) : Number.NaN;

	return Number.isNaN(timestamp) ? value : getDateTimeFormat().format(timestamp);
};

const formatSize = (width: number, height: number): string =>
	`${Math.round(width)} × ${Math.round(height)}px`;

// 75 -> "1:15", 3700 -> "1:01:40"
const formatDuration = (seconds: number): string => {
	const total = Math.round(seconds);
	const parts = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
	// Hours only when there are any; the leading part isn't zero-padded
	const [first, ...rest] = parts[0] ? parts : parts.slice(1);

	return [String(first), ...rest.map((part) => String(part).padStart(2, '0'))].join(':');
};

// Whether any text inside the element (what textContent joins) is more than whitespace. Stops at
// the first such text node instead of building the whole text of large elements to trim it.
// \S matches anything but the whitespace trim() removes (both use the same set).
const NON_WHITESPACE = /\S/;

const hasText = (element: Element): boolean => {
	const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);

	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (NON_WHITESPACE.test(node.nodeValue ?? '')) {
			return true;
		}
	}

	return false;
};

const showsText = (element: Element): boolean =>
	element.matches(TEXT_CONTROL_SELECTOR) ||
	(!element.matches(NON_TEXT_SELECTOR) && hasText(element));

// Contrast of the text against what's actually behind it, with the WCAG level it reaches
const getContrast = (
	styles: CSSStyleDeclaration,
	background: EffectiveBackground,
): string | null => {
	const text = toRgba(styles.color);

	if (text.a === 0) {
		return null;
	}

	const ratio = contrast(composite(text, background.color), background.color);

	const size = Number.parseFloat(styles.fontSize);
	const isLarge =
		size >= LARGE_TEXT_SIZE ||
		(size >= LARGE_BOLD_TEXT_SIZE && Number.parseFloat(styles.fontWeight) >= BOLD_WEIGHT);
	const minimums = CONTRAST_MINIMUMS[isLarge ? 'large' : 'normal'];
	const level =
		ratio >= minimums.aaa ? 'contrastAAA' : ratio >= minimums.aa ? 'contrastAA' : 'contrastFail';

	// Truncated, not rounded: WCAG doesn't round, so 4.499:1 fails AA
	const value = message('contrastValue', [
		(Math.floor(ratio * 100) / 100).toString(),
		message(level),
	]);

	return background.hasImage ? `${value} ${message('contrastApproximate')}` : value;
};

const getTextFields = (element: Element, styles: CSSStyleDeclaration): MetadataField[] => {
	if (!showsText(element)) {
		return [];
	}

	// Resolved once for both the background color and contrast fields
	const background = getEffectiveBackground(element, getCanvasColor());

	return [
		field('font', 'fieldFontLabel', styles.fontFamily),
		field('font-size', 'fieldFSizeLabel', styles.fontSize),
		field('font-weight', 'fieldFontWeightLabel', styles.fontWeight),
		field(
			'font-style',
			'fieldFontStyleLabel',
			styles.fontStyle === 'normal' ? null : styles.fontStyle,
		),
		field('line-height', 'fieldLineHeightLabel', styles.lineHeight),
		field(
			'letter-spacing',
			'fieldLetterSpacingLabel',
			styles.letterSpacing === 'normal' ? null : styles.letterSpacing,
		),
		field('text-color', 'fieldTextColorLabel', parseColor(styles.color), 'color'),
		field('background-color', 'fieldBackgroundColorLabel', toCss(background.color), 'color'),
		field('contrast', 'fieldContrastLabel', getContrast(styles, background)),
	];
};

// The link the element is or is inside of, so clicking any part of a link (or a card link
// wrapping a whole block) shows where it goes
const getLinkFields = (element: Element): MetadataField[] => {
	const link = element.closest('a[href]');

	if (!link) {
		return [];
	}

	const download = link.getAttribute('download');
	const opensInNewTab = link.getAttribute('target')?.toLowerCase() === '_blank';

	return [
		urlField('link', 'fieldLinkLabel', link.getAttribute('href')),
		field('link-new-tab', 'fieldNewTabLabel', opensInNewTab ? message('yes') : null),
		field(
			'link-download',
			'fieldDownloadLabel',
			download === null ? null : download || message('yes'),
		),
	];
};

// Where media and embedded content come from: what the browser actually loaded (srcset,
// <picture> and <source> pick one of several) or else the declared source
const getSource = (element: Element): Value => {
	if (element instanceof HTMLObjectElement) {
		return element.getAttribute('data');
	}

	if (element instanceof HTMLImageElement || element instanceof HTMLMediaElement) {
		return (
			element.currentSrc ||
			element.getAttribute('src') ||
			element.querySelector(':scope > source')?.getAttribute('src')
		);
	}

	return element.getAttribute('src');
};

// Size of the image, video or canvas bitmap, which the page may display scaled
const getIntrinsicSize = (element: Element): string | null => {
	const [width, height] =
		element instanceof HTMLImageElement
			? [element.naturalWidth, element.naturalHeight]
			: element instanceof HTMLVideoElement
				? [element.videoWidth, element.videoHeight]
				: element instanceof HTMLCanvasElement
					? [element.width, element.height]
					: [0, 0];

	return width && height ? formatSize(width, height) : null;
};

// Alt text, telling apart images marked as decorative (alt="") from those missing it
const getAlt = (element: Element): Value => {
	if (!(element instanceof HTMLImageElement)) {
		return null;
	}

	const alt = element.getAttribute('alt');

	return alt === null ? message('altMissing') : alt.trim() || message('altDecorative');
};

const getMediaFields = (element: Element): MetadataField[] => {
	if (!(element instanceof HTMLMediaElement)) {
		return [];
	}

	// Captions, subtitles and audio descriptions, by their label or else their language (chapters
	// and metadata tracks aren't meant to be read)
	const captions = [
		...element.querySelectorAll(':scope > track:not([kind="chapters" i], [kind="metadata" i])'),
	]
		.map((track) => {
			const language = track.getAttribute('srclang');
			return track.getAttribute('label') || (language && getLanguageName(language));
		})
		.filter(Boolean)
		.join(', ');

	return [
		field(
			'duration',
			'fieldDurationLabel',
			Number.isFinite(element.duration) ? formatDuration(element.duration) : null,
		),
		urlField('poster', 'fieldPosterLabel', element.getAttribute('poster')),
		field('captions', 'fieldCaptionsLabel', captions),
		field('playback', 'fieldPlaybackLabel', listFlags(element, PLAYBACK_FLAGS)),
	];
};

const getVisualFields = (element: Element, styles: CSSStyleDeclaration): MetadataField[] => {
	const backgroundImage = parseBackgroundImage(styles.backgroundImage);
	const isEmbedded = element.matches(VISUAL_SELECTOR);

	if (!isEmbedded && !backgroundImage) {
		return [];
	}

	const size = getContentSize(element, styles);

	return [
		field('width', 'fieldWidthLabel', `${Math.round(size.width)}px`),
		field('height', 'fieldHeightLabel', `${Math.round(size.height)}px`),
		field('intrinsic-size', 'fieldIntrinsicSizeLabel', getIntrinsicSize(element)),
		...(isEmbedded ? [urlField('src', 'fieldSourceLabel', getSource(element))] : []),
		field('alt', 'fieldDescLabel', getAlt(element)),
		...getMediaFields(element),
		urlField('background-image', 'fieldBackgroundImageLabel', backgroundImage),
	];
};

// Accessible label of a form control: its <label> elements, else aria-label
const getControlLabel = (element: Element): Value => {
	const labels =
		'labels' in element && element.labels instanceof NodeList
			? [...element.labels].map((label) => label.textContent?.trim()).filter(Boolean)
			: [];

	return labels.join(', ') || element.getAttribute('aria-label');
};

// Values are left out on purpose, as they may be private (passwords, personal details); only
// meters, progress bars and outputs, which display their value, show it
const getFormFields = (element: Element): MetadataField[] => {
	if (!element.matches(FORM_SELECTOR)) {
		return [];
	}

	// Buttons all read as "Button" whatever their type; selects are dropdowns unless they show
	// several options at once
	const typeKey =
		element instanceof HTMLInputElement
			? element.type
			: element instanceof HTMLSelectElement && (element.multiple || element.size > 1)
				? 'listbox'
				: element.localName;
	const typeMessage = CONTROL_TYPES[typeKey];
	const value =
		element instanceof HTMLMeterElement || element instanceof HTMLProgressElement
			? `${element.value} / ${element.max}`
			: element instanceof HTMLOutputElement
				? element.value
				: null;

	return [
		field('control-type', 'fieldTypeLabel', typeMessage && message(typeMessage)),
		field('control-label', 'fieldControlLabel', getControlLabel(element)),
		field('placeholder', 'fieldPlaceholderLabel', element.getAttribute('placeholder')),
		field('control-state', 'fieldStateLabel', listFlags(element, STATE_FLAGS)),
		field('control-value', 'fieldValueLabel', value),
	];
};

// Attributes that hold information the page doesn't show as text
const getAttributeFields = (element: Element): MetadataField[] => {
	// SVG titles are a <title> child rather than an attribute
	const title =
		element.getAttribute('title') ??
		(element.localName === 'svg' ? element.querySelector(':scope > title')?.textContent : null);

	return [
		field('title', 'fieldTitleLabel', title),
		...(element.matches('time, del, ins')
			? [field('datetime', 'fieldDateTimeLabel', formatDateTime(element.getAttribute('datetime')))]
			: []),
		...(element.matches('q, blockquote, del, ins')
			? [urlField('cite', 'fieldCiteLabel', element.getAttribute('cite'))]
			: []),
	];
};

// Fields to show in the Data Box. Empty values are skipped when rendering.
export const getMetadata = (element: Element): MetadataField[] => {
	const styles = getComputedStyle(element);

	return [
		...getTextFields(element, styles),
		...getFormFields(element),
		...getVisualFields(element, styles),
		...getLinkFields(element),
		...getAttributeFields(element),
	];
};
