<p align="center">
  <img src="img/logo128.png" alt="Web Inspector logo" width="96" height="96">
</p>

<h1 align="center">Web Inspector</h1>

<p align="center">
  Click any element on a web page to see its font, colors, size and source — no DevTools needed.
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/web-inspector/enibedkmbpadhfofcgjcphipflcbpelf">Chrome Web Store</a> ·
  <a href="#development">Development</a> ·
  <a href="LICENSE">MIT License</a>
</p>

---

Ever wondered which font a website uses, or the exact text color? Need an image's
dimensions or a video's source URL without downloading anything? Web Inspector shows
it in a small card right next to the element.

## Features

- **Text** — font family, size, weight, style, line height and letter spacing
- **Colors** — text color, the background actually behind the text, and their WCAG contrast
  ratio (AA/AAA); switch any color between RGB and HEX
- **Images, icons and drawings** — displayed and original size, the file actually shown, and
  its description (alt text), telling a missing one from an image marked as decorative
- **Audio and video** — duration, poster, captions and playback options
- **Links** — where the link goes, whether it opens in a new tab or downloads a file, also
  when clicking anything inside a link
- **Embedded content** — source of embedded pages and plugins
- **Form fields and buttons** — kind of field, label, placeholder and state such as required or
  disabled (what's typed in is never shown)
- **Background images** — URL of the background image
- Tooltips, dates and quote sources
- Works on pages that add content while you inspect

## Screenshots

|                                    Text                                     |                                  Image                                   |
| :-------------------------------------------------------------------------: | :----------------------------------------------------------------------: |
| <img src="img/screenshot_text.png" alt="Inspecting a headline" width="400"> | <img src="img/screenshot_img.png" alt="Inspecting an image" width="400"> |

## Usage

1. Click the Web Inspector icon in the toolbar. It turns active on that tab.
2. Hover over the page and click the element you want to inspect.
3. Read the details in the card. Click outside it to close it.
4. Click the icon again, or press `Esc`, to turn inspection off.

> **Note:** Web Inspector only runs on a tab when you click its icon there, so it needs no access
> to your browsing data. Chrome doesn't let extensions run on `chrome://` pages or the Chrome Web
> Store. Reloading or leaving the page turns inspection off.

## Installation

Install from the [Chrome Web Store](https://chromewebstore.google.com/detail/web-inspector/enibedkmbpadhfofcgjcphipflcbpelf).

## Development

Requires Node 24+ (see `.nvmrc`) and Yarn 4 (via Corepack). Written in
[TypeScript](https://www.typescriptlang.org) and built on Manifest V3 with
[Vite](https://vite.dev) and [CRXJS](https://crxjs.dev).

```
nvm install
corepack enable
yarn
yarn build
```

- `yarn build` type-checks the code, then writes a production build of the extension to `dist/`.
- `yarn typecheck` only type-checks the code (Vite strips types without checking them).
- `yarn dev` writes a development build to `dist/` and reloads the extension when you change a file.
- `yarn package` builds the extension and zips `dist/` into `web-inspector.zip`, ready for the
  Chrome Web Store.

To release, bump `version` in `package.json`, commit, then push a matching tag
(`git tag v1.0.0 && git push origin v1.0.0`). The release workflow uploads and publishes the
extension to the Chrome Web Store and creates a GitHub release with the zip attached.

To load your local build:

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `dist/` folder.
3. After a production rebuild, click the reload icon on the extension's card.

## Contributing

Issues and pull requests are welcome on
[GitHub](https://github.com/bensampaio/chrome-extension-web_inspector).

## License

[MIT](LICENSE) © Bruno Sampaio
