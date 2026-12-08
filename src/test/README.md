# Testing guidelines

Unit tests run with [Vitest](https://vitest.dev) in [happy-dom](https://github.com/capricorn86/happy-dom),
with [Testing Library](https://testing-library.com) for DOM queries and matchers. Run them with Node 24
(`nvm use`):

- `yarn test`: watch mode
- `yarn test --run`: single run (CI)
- `yarn test:coverage`: coverage report, with thresholds in `vitest.config.ts`

`setup.ts` stubs the `chrome` APIs and cleans the DOM after each test. `helpers.ts` stands in for
what happy-dom doesn't do (layout, hit testing, resize observation).

## Files

- One test file per source file, next to it: `foo.ts` → `foo.test.ts`.
- No tests for type-only modules (`types.ts`, `shared/messages.ts`) or CSS.

## Naming

- `describe('<exported function or behaviour>')`, nested by scenario when it helps.
- `it('<does something> when <condition>')`: present tense, observable behaviour, no "should".
  For example `it('returns the first url() layer when there are several layers')`.
- Tables of cases use `test.for` (or `it.for`) with object rows, so each case is named after its
  values: `it.for([{ input, expected }])('formats $input as $expected', ...)`.

## Structure

- Arrange, act, assert, separated by blank lines. One behaviour per test; several `expect`s are fine
  when they describe the same outcome.
- Build fixtures with `document.body.innerHTML = '...'` or `createElement` (`content/functions/dom.ts`).
- Find elements by id or with the exported class constants (`BOX_CLASS`, `ELEMENT_CLASS`), never
  hard-coded class names.

## Imports

- Globals are off: import `describe`, `it`, `expect`, `vi`, hooks from `vitest`.
- Import source modules with relative paths and no extension, like the source does.
- Reuse exported constants in assertions (`WHITE`, `BLACK`, `gray()`, `COLOR_FORMATS`, `BOX_CLASS`).

## Mocks

- `vi.mock(path, factory)` at the top of the file. For a partial mock, spread the original:
  `vi.mock(path, async (importOriginal) => ({ ...(await importOriginal()), fn: vi.fn() }))`.
- Access mocks with `vi.mocked(fn)`.
- Before every test, `mockReset` and `restoreMocks` clear calls, reset `vi.fn(impl)` to `impl`
  (bare `vi.fn()` to returning `undefined`) and restore `vi.spyOn` spies. Set return values in
  `beforeEach` or in the test, never at module level.
- **Never call `vi.unstubAllGlobals()` or enable `unstubGlobals`**: it removes the `chrome` stub.
- Replace other globals only through `helpers.ts`, which restores them after the test.
- Code that runs on import (`background/index.ts`, `content/index.ts`, `metadata.ts` reading the UI
  language) runs before the mocks are reset. Test it with `vi.resetModules()` and
  `await import('./module')` inside the test, then import the mocked modules again to get the
  instances the fresh module uses.
- `chrome.i18n.getMessage` returns the message name (`'fieldFontLabel'`), with substitutions
  appended (`'contrastValue:4.54|contrastAA'`), and `''` for names missing from
  `public/_locales/en/messages.json`. Assert message names, not English text.
- Silence expected console output with `vi.spyOn(console, 'debug').mockImplementation(() => {})`
  and assert on the spy.

## Module state

`setup.ts` clears `<head>`, `<body>`, the root element's style, the scroll position and the color
scheme after each test. Modules that keep state are reset by their test file's own `afterEach`,
which runs first: `hideBox()` (box), `abort()` + `stopTracking()` (elements), toggling the inspector
off (inspector), `globalThis.webInspectorListener = undefined` (content script entry).

## Assertions

- Floats: `toBeCloseTo(value, 2)`. Objects (style maps, colors): `toEqual`.
- Expected values are worked out independently (by hand, or from another library like culori's
  `wcagContrast`), with a short comment on how. Never copy the output of the code under test.
- Caches are tested through what they return (`toBe` the same object, no repeated work), not through
  their size or keys.

## Events

- `fireEvent` from `@testing-library/dom`, or
  `element.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, cancelable: true }))`.
  Without `cancelable: true`, `defaultPrevented` stays `false`.
- `@testing-library/user-event` only where it doesn't depend on layout.

## Timers

- Fake timers (`vi.useFakeTimers()`) only where the code uses `requestAnimationFrame` or
  `setTimeout` (`box/index.ts`). Step with `vi.advanceTimersToNextFrame()` and
  `vi.advanceTimersByTime(ms)`. `setup.ts` switches back to real timers after each test.
- No fake timers in `metadata.ts` tests: they replace `Date`, which date formatting depends on.
- With real timers, wait for promise chains with `flushPromises()` (`helpers.ts`) or `vi.waitFor`.

## happy-dom limits

| Limit                                                                                                                                         | Workaround                                                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| No layout: `getBoundingClientRect` is all zeros; `offsetHeight`, `clientWidth`, `clientHeight` are 0                                          | `mockRect`, `stubViewport`, `vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get')`                              |
| No `document.elementsFromPoint`; `elementFromPoint` returns `null`                                                                            | `stubElementsFromPoint`                                                                                           |
| `ResizeObserver` never calls back                                                                                                             | `installFakeResizeObserver`                                                                                       |
| `MediaQueryList.addEventListener` ignores `{ signal }`                                                                                        | mock `darkModeQuery` as an `EventTarget`                                                                          |
| `matchMedia` follows `happyDOM.settings.device.prefersColorScheme`                                                                            | set it in the test; reset after each test                                                                         |
| Computed `backgroundImage` and `backgroundColor` are `''` when unset (not `'none'` / transparent), so every element counts as having an image | `mockComputedStyle`, or set inline styles                                                                         |
| Computed `color` is `''` when unset; `fontWeight` is `'normal'`                                                                               | set inline styles                                                                                                 |
| `box.css?inline` is empty, so the box's `min-width` and `border-width` are `''`                                                               | `mockComputedStyle`                                                                                               |
| `ariaLabel` and `ariaHidden` aren't reflected to attributes                                                                                   | assert the properties; find by `title` or role instead of accessible name                                         |
| `option.defaultSelected = true` doesn't select the option                                                                                     | assert `defaultSelected`, not `select.value`                                                                      |
| `select.size`, `video.videoWidth`, `media.duration`, `img.naturalWidth` aren't set                                                            | `Object.defineProperty(element, 'duration', { value: 75 })`                                                       |
| Events from a shadow root aren't retargeted to the host                                                                                       | dispatch on the host to simulate what the page sees                                                               |
| Errors thrown in event listeners are swallowed                                                                                                | assert effects, not that something throws                                                                         |
| Tag selectors ignore case (`svg.matches('SVG')` is `true`)                                                                                    | don't test case sensitivity of tag names                                                                          |
| The `i` flag of attribute selectors is ignored (`[type="checkbox" i]` doesn't match `type="CHECKBOX"`)                                        | use lowercase values; cover uppercase in a separate `it.fails` with a comment, to drop once happy-dom supports it |
| The page URL (and `document.baseURI`) is `http://localhost:3000/`                                                                             | expect URLs resolved against it; `<base href>` works                                                              |

## What not to test

Type-only modules, CSS, private implementation details (cache sizes, internal keys) and Chrome's own
behaviour.
