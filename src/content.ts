import './content.css';
import type { ExtensionMessage, StatusChangedMessage, ToggleStatusResponse } from './messages';

interface MetadataField {
	id: string;
	label: string;
	value: string | null | undefined;
}

// The Data Box currently shown and the element it inspects
interface OpenBox {
	element: Element;
	contentBox: HTMLDivElement;
	dataBox: HTMLDivElement;
	fillerBox: HTMLDivElement;
	closeButton: HTMLDivElement;
}

// Inline styles set by utils.setStyles; numbers are converted to pixels
type StyleProperty =
	'top' | 'bottom' | 'left' | 'right' |
	'width' | 'height' | 'display' |
	'paddingTop' | 'paddingBottom' | 'marginTop' | 'marginBottom';
type StyleMap = Partial<Record<StyleProperty, string | number>>;

// Checks the node type rather than using instanceof, which fails for nodes from other frames
const isElement = (target: EventTarget | null): target is Element =>
	target !== null && 'nodeType' in target && target.nodeType === Node.ELEMENT_NODE;

// Computed style properties read by utils.contentSize
type BoxProperty =
	'paddingLeft' | 'paddingRight' | 'paddingTop' | 'paddingBottom' |
	'borderLeftWidth' | 'borderRightWidth' | 'borderTopWidth' | 'borderBottomWidth';

const wi = {

	css: {
		ELEMENT: 'chrome-extension-wi-element',
		COLOR_SELECT_CLASS: 'chrome-extension-wi-color_select',
		CLOSE_BUTTON_CLASS: 'chrome-extension-wi-close_button',
		CONTENT_BOX_CLASS: 'chrome-extension-wi-content_box',
		DATA_BOX_CLASS: 'chrome-extension-wi-data_box',
		DATA_FIELD: 'chrome-extension-wi-data_field',
		FILLER_BOX_CLASS: 'chrome-extension-wi-filler_box',
	},

	current: {
		active: false,
		box: null as OpenBox | null,
		elements: new Set<Element>(),
		observer: new MutationObserver((mutations) => {
			mutations.forEach((mutation) => {
				mutation.addedNodes.forEach((node) => {
					if (isElement(node)) {
						wi.events.elementCreated(node);
					}
				});
			});
		}),

		addElements(newElements: Element[]): void {
			newElements.forEach((element) => {
				element.classList.add(wi.css.ELEMENT);
				element.addEventListener('click', wi.events.elementClick);
				this.elements.add(element);
			});
		},

		resetElements(): void {
			this.elements.forEach((element) => {
				element.classList.remove(wi.css.ELEMENT);
				element.removeEventListener('click', wi.events.elementClick);
			});
			this.elements.clear();
		},

		toggleStatus(): void {
			// Change Application Status
			this.active = !this.active;

			if (this.active) {
				this.addElements(wi.elements.findIn(document));

				// Watch for elements added to the page while active
				this.observer.observe(document.body, { childList: true, subtree: true });

				// Remove Data Box when user clicks outside
				document.addEventListener('click', wi.events.documentClicked);

				// Deactivate on ESC and move Data Box on resize or scroll
				window.addEventListener('keydown', wi.events.keyPress);
				window.addEventListener('resize', wi.events.windowResizeOrScroll);
				window.addEventListener('scroll', wi.events.windowResizeOrScroll);
			}
			else {
				this.observer.disconnect();
				this.resetElements();
				wi.box.remove();

				document.removeEventListener('click', wi.events.documentClicked);
				window.removeEventListener('keydown', wi.events.keyPress);
				window.removeEventListener('resize', wi.events.windowResizeOrScroll);
				window.removeEventListener('scroll', wi.events.windowResizeOrScroll);
			}
		},
	},

	elements: {
		selector: '',
		containers: '',
		filter: '',

		CONTENT: [ 'ARTICLE', 'ASIDE', 'DIV', 'FIELDSET', 'FOOTER', 'FORM', 'HEADER', 'MAIN', 'NAV', 'OL', 'SECTION', 'TABLE', 'UL' ],
		FORM: [ 'BUTTON', 'INPUT', 'KEYGEN', 'OUTPUT', 'SELECT', 'TEXTAREA' ],
		GAME: [ 'CANVAS' ],
		MULTIMEDIA: [ 'AUDIO', 'IMG', 'VIDEO' ],
		REFERENCE: [ 'A', 'IFRAME', 'EMBED', 'OBJECT' ],
		TEXT: [
			'ABBR', 'ADDRESS',
			'B', 'BDI', 'BDO', 'BLOCKQUOTE',
			'CAPTION', 'CITE', 'CODE',
			'DD', 'DEL', 'DIV', 'DFN', 'DIALOG', 'DT',
			'EM',
			'FIGCAPTION',
			'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
			'I', 'INS',
			'LABEL', 'LEGEND', 'LI',
			'MARK',
			'P', 'PRE',
			'Q',
			'S', 'SAMP', 'SMALL', 'SPAN', 'STRONG', 'SUB', 'SUMMARY', 'SUP',
			'TIME', 'TH', 'TD',
			'U',
			'VAR'
		],

		init(): void {
			this.selector = this.REFERENCE.join(',') + ',' + this.TEXT.join(',') + ',' + this.MULTIMEDIA.join(',');
			this.containers = this.CONTENT.join(',');
			this.filter = ':not(:has(' + this.containers + '))';
		},

		// Inspectable descendants of root that don't contain any containers
		findIn(root: ParentNode): Element[] {
			return [...root.querySelectorAll(this.selector)].filter((element) => element.matches(this.filter));
		},
	},

	events: {

		documentClicked(): void {
			if (wi.current.active) {
				wi.box.remove();
			}
		},

		elementCreated(node: Element): void {
			if (wi.current.active) {
				const elementsLogic = wi.elements;

				if (!node.classList.contains(wi.css.CONTENT_BOX_CLASS)) {
					const newElements = elementsLogic.findIn(node).filter((element) => !element.classList.contains(wi.css.ELEMENT));

					// If the created DOM is a inspectable element and doesn't contain any containers
					if (!node.classList.contains(wi.css.ELEMENT) && node.matches(elementsLogic.selector) && !node.querySelector(elementsLogic.containers)) {
						newElements.push(node);
					}

					// Add new Elements to Current Elements List
					wi.current.addElements(newElements);
				}
			}
		},

		elementClick(event: Event): void {
			if (wi.current.active) {
				event.preventDefault();
				event.stopPropagation();

				// Remove existing box
				wi.box.remove();

				// Add new box
				if (isElement(event.target)) {
					wi.box.add(event.target);
				}
			}
		},

		keyPress(event: KeyboardEvent): void {
			if (wi.current.active) {

				// If 'ESC' is pressed deactivate and tell the background page to update the icon
				if (event.key === 'Escape') {
					wi.current.toggleStatus();
					chrome.runtime.sendMessage<StatusChangedMessage>({ action: 'statusChanged', active: wi.current.active });
				}
			}
		},

		windowResizeOrScroll(): void {
			if (wi.current.active && wi.current.box) {
				wi.box.setStyles(wi.current.box);
			}
		},

	},

	box: {

		add(elementToInspect: Element): void {
			const contentBox = wi.utils.createDiv(wi.css.CONTENT_BOX_CLASS);
			const dataBox = wi.utils.createDiv(wi.css.DATA_BOX_CLASS);
			const fillerBox = wi.utils.createDiv(wi.css.FILLER_BOX_CLASS);
			const closeButton = wi.utils.createDiv(wi.css.CLOSE_BUTTON_CLASS, 'X');
			const escape = wi.utils.escapeHtml;

			// Get Element Metadata
			const metadata = this.getMetadata(elementToInspect);

			// Set Data Box Content
			let htmlMetadata = '<form>';

			for(let i = 0; i < metadata.length; i++) {
				const field = metadata[i];

				if (field.value) {
					const value = escape(field.value);

					htmlMetadata+=
						`<div class="${wi.css.DATA_FIELD}">
							<label for="${field.id}">${escape(field.label)}:</label>` +
							(field.id.indexOf('src') != -1 ?
								`<a href="${value}" target="_blank">${value}</a>` :
								`<span>${value}</span>`
							) +
							(field.id.indexOf('color') != -1?
								`<select class="${wi.css.COLOR_SELECT_CLASS}">
									<option value="hex">HEX</option>
									<option value="rgb" selected>RGB</option>
								</select>` :
								''
							) +
						'</div>';
				}
			}

			htmlMetadata+= '</form>';

			// Set Content Box Events
			contentBox.addEventListener('click', (event) => {
				event.stopPropagation();
			});

			contentBox.addEventListener('change', (event) => {
				const select = isElement(event.target) ? event.target.closest('select.' + wi.css.COLOR_SELECT_CLASS) : null;

				// The select and its field are created by this script, so instanceof is reliable here
				if (!(select instanceof HTMLSelectElement)) {
					return;
				}

				const field = select.previousElementSibling;

				if (!(field instanceof HTMLElement)) {
					return;
				}

				const colorType = select.value;
				const rgbValue = field.dataset.rgb || field.textContent || '';
				const hexValue = field.dataset.hex || wi.utils.colors.rgb2hex(rgbValue);

				// Set values
				field.dataset.rgb = rgbValue;
				field.dataset.hex = hexValue;

				switch(colorType) {
					case 'rgb':
						field.textContent = rgbValue;
					break;

					case 'hex':
						field.textContent = hexValue;
					break;
				}
			});

			closeButton.addEventListener('click', wi.events.documentClicked);

			// Add Data Box to the Content Box
			dataBox.innerHTML = htmlMetadata;
			contentBox.append(closeButton, dataBox, fillerBox);

			// Add Content Box to Document
			document.body.append(contentBox);

			const box: OpenBox = { element: elementToInspect, contentBox, dataBox, fillerBox, closeButton };

			// Set Content Box Styles
			this.setStyles(box);

			wi.current.box = box;
		},

		getMetadata(elementToInspect: Element): MetadataField[] {
			const textMetadata: MetadataField[] = [];
			const refMetadata: MetadataField[] = [];
			const multimediaMetadata: MetadataField[] = [];

			const styles = getComputedStyle(elementToInspect);
			const tagName = elementToInspect.tagName;
			const text = elementToInspect.textContent;
			const textColor = wi.utils.parseColor(styles.color);
			const backgroundColor = wi.utils.parseColor(styles.backgroundColor);
			const backgroundImage = wi.utils.parseBackgroundImage(styles.backgroundImage);
			const href = wi.utils.parseSourceURL(elementToInspect.getAttribute('href'));
			const source = wi.utils.parseSourceURL(
				elementToInspect.getAttribute('src') ||
				elementToInspect.querySelector(':scope > source')?.getAttribute('src')
			);

			// Set Text Metadata
			if (text) {
				textMetadata.push(
					{ id: 'font', label: chrome.i18n.getMessage('fieldFontLabel'), value: styles.fontFamily },
					{ id: 'fsize', label: chrome.i18n.getMessage('fieldFSizeLabel'), value: styles.fontSize },
					{ id: 'text-color', label: chrome.i18n.getMessage('fieldTextColorLabel'), value: textColor },
					{ id: 'background-color', label: chrome.i18n.getMessage('fieldBackgroundColorLabel'), value: backgroundColor },
				);
			}

			// Set Reference Metadata
			if (wi.elements.REFERENCE.includes(tagName)) {
				refMetadata.push(
					{ id: 'src', label: chrome.i18n.getMessage('fieldSourceLabel'), value: href || source },
					{ id: 'lang', label: chrome.i18n.getMessage('fieldLangLabel'), value: elementToInspect.getAttribute('hreflang') },
				);
			}

			// Set Multimedia Metadata
			if (wi.elements.MULTIMEDIA.includes(tagName) || backgroundImage) {
				const size = wi.utils.contentSize(elementToInspect, styles);

				multimediaMetadata.push(
					{ id: 'width', label: chrome.i18n.getMessage('fieldWidthLabel'), value: size.width + 'px' },
					{ id: 'height', label: chrome.i18n.getMessage('fieldHeightLabel'), value: size.height + 'px' },
					{ id: 'src', label: chrome.i18n.getMessage('fieldSourceLabel'), value: source },
					{ id: 'desc', label: chrome.i18n.getMessage('fieldDescLabel'), value: elementToInspect.getAttribute('alt') },
					{ id: 'image-src', label: chrome.i18n.getMessage('fieldBackgroundImageLabel'), value: backgroundImage },
				);
			}

			return [
				...textMetadata,
				...refMetadata,
				...multimediaMetadata,
			];
		},

		setStyles({ element: elementToInspect, contentBox, dataBox, fillerBox, closeButton }: OpenBox): void {
			const contentBoxComputed = getComputedStyle(contentBox);

			const windowWidth = window.innerWidth;
			const viewportHeight = document.documentElement.clientHeight;

			const elementRect = elementToInspect.getBoundingClientRect();
			const elementWidth = elementRect.width;
			const elementHeight = elementRect.height;

			let boxWidth = parseInt(contentBoxComputed.minWidth, 10);
			boxWidth = (elementWidth > boxWidth ? elementWidth : boxWidth);
			const boxBorder = parseInt(contentBoxComputed.borderTopWidth, 10);

			// Set Content Box Width
			wi.utils.setStyles(contentBox, { width: boxWidth });

			// Height of the data area (padding included, margins excluded so it's stable across calls)
			const dataHeight = dataBox.offsetHeight;

			const elementPosition = {
				top: elementRect.top + window.scrollY,
				left: elementRect.left + window.scrollX,
			};
			const boxPosition = {
				top: elementPosition.top - boxBorder,
				left: elementPosition.left - boxBorder,
				right: elementPosition.left + boxWidth + boxBorder,
			};

			// Open upwards when the data doesn't fit below the element in the visible window but fits above it
			const fitsBelow = elementRect.bottom + dataHeight + boxBorder <= viewportHeight;
			const fitsAbove = elementRect.top - dataHeight - boxBorder >= 0;
			const openUpwards = !fitsBelow && fitsAbove;

			const contentBoxStyles: StyleMap = {};
			const dataBoxStyles: StyleMap = {};
			const fillerBoxStyles: StyleMap = {};

			closeButton.classList.add('top');

			// Set Horizontal Position
			if (boxPosition.right > windowWidth) {
				contentBoxStyles.left = 'initial';
				contentBoxStyles.right = windowWidth - (elementPosition.left + elementWidth + boxBorder);

				fillerBoxStyles.left = 0;
				fillerBoxStyles.right = 'initial';

				closeButton.classList.remove('right');
				closeButton.classList.add('left');
			}
			else {
				contentBoxStyles.left = boxPosition.left;
				contentBoxStyles.right = 'initial';

				fillerBoxStyles.left = 'initial';
				fillerBoxStyles.right = 0;

				closeButton.classList.remove('left');
				closeButton.classList.add('right');
			}

			// Set Vertical Position
			if (openUpwards) {
				// Data area sits above the element, so the box starts one border plus the data height above it
				contentBoxStyles.top = elementPosition.top - boxBorder - dataHeight;
				contentBoxStyles.bottom = 'initial';

				dataBoxStyles.paddingTop = 0;
				dataBoxStyles.paddingBottom = boxBorder / 2;
				dataBoxStyles.marginTop = 0;
				dataBoxStyles.marginBottom = elementHeight;

				fillerBoxStyles.top = 'initial';
				fillerBoxStyles.bottom = 0;
			}
			else {
				contentBoxStyles.top = boxPosition.top;
				contentBoxStyles.bottom = 'initial';

				dataBoxStyles.paddingTop = boxBorder / 2;
				dataBoxStyles.paddingBottom = 0;
				dataBoxStyles.marginTop = elementHeight;
				dataBoxStyles.marginBottom = 0;

				fillerBoxStyles.top = 0;
				fillerBoxStyles.bottom = 'initial';
			}

			// Set Filler Box Width and Height
			if (boxWidth > elementWidth) {
				fillerBoxStyles.width = boxWidth - elementWidth;
				fillerBoxStyles.height = elementHeight;
				fillerBoxStyles.display = 'block';
			}
			else {
				fillerBoxStyles.display = 'none';
			}

			wi.utils.setStyles(fillerBox, fillerBoxStyles);
			wi.utils.setStyles(dataBox, dataBoxStyles);
			wi.utils.setStyles(contentBox, contentBoxStyles);
		},


		remove(): void {
			wi.current.box?.contentBox.remove();
			wi.current.box = null;
		},

	},

	utils: {

		colors: {
			rgbRegex: /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/,
			hexDigits: ['0','1','2','3','4','5','6','7','8','9','a','b','c','d','e','f'],

			rgb2hex(rgb: string): string {
				const match = rgb.match(this.rgbRegex);

				// Leave values that aren't plain rgb() (e.g. rgba with alpha) untouched
				if (!match) {
					return rgb;
				}

				return '#' + this.hex(match[1]) + this.hex(match[2]) + this.hex(match[3]);
			},

			hex(x: string): string {
				const n = Number(x);
				return isNaN(n) ? '00' : this.hexDigits[(n - n % 16) / 16] + this.hexDigits[n % 16];
			},
		},

		createDiv(className: string, text?: string): HTMLDivElement {
			const div = document.createElement('div');
			div.className = className;

			if (text) {
				div.textContent = text;
			}

			return div;
		},

		// Apply a map of styles, adding 'px' to numeric values like jQuery's .css() did
		setStyles(element: HTMLElement, styles: StyleMap): void {
			for (const [property, value] of Object.entries(styles)) {
				if (value !== undefined) {
					// setProperty takes CSS names, e.g. paddingTop -> padding-top
					const cssProperty = property.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase());
					element.style.setProperty(cssProperty, typeof value === 'number' ? value + 'px' : value);
				}
			}
		},

		// Content-box size (what jQuery's .width() / .height() returned)
		contentSize(element: Element, styles: CSSStyleDeclaration): { width: number; height: number } {
			const rect = element.getBoundingClientRect();
			const px = (property: BoxProperty): number => parseFloat(styles[property]) || 0;

			return {
				width: rect.width - px('paddingLeft') - px('paddingRight') - px('borderLeftWidth') - px('borderRightWidth'),
				height: rect.height - px('paddingTop') - px('paddingBottom') - px('borderTopWidth') - px('borderBottomWidth'),
			};
		},

		escapeHtml(str: string): string {
			return String(str)
				.replace(/&/g, '&amp;')
				.replace(/</g, '&lt;')
				.replace(/>/g, '&gt;')
				.replace(/"/g, '&quot;')
				.replace(/'/g, '&#39;');
		},

		parseColor(str: string): string {
			return str == 'transparent' ? '' : str;
		},

		parseBackgroundImage(str: string): string {
			const match = str.match(/^url\(["']?(.*?)["']?\)$/);
			return match ? this.parseSourceURL(match[1]) ?? '' : '';
		},

		parseSourceURL(str: string | null | undefined): string | null | undefined {
			if (str && str.indexOf('://') == -1) {
				str = window.location.protocol + '//' + window.location.host + (window.location.port ? ':' + window.location.port : '' ) + (str.charAt(0) == '/' ? '' : '/') + str;
			}

			return str;
		},

	}

};

wi.elements.init();

// When the extension icon is clicked the background page asks to toggle
chrome.runtime.onMessage.addListener((request: ExtensionMessage | undefined, _sender, sendResponse: (response: ToggleStatusResponse) => void) => {
	if (request && request.action === 'toggleStatus') {
		wi.current.toggleStatus();
		sendResponse({ active: wi.current.active });
	}
});
