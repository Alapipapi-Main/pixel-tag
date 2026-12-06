# Pixel Tag

Create QR codes in seconds.

Pixel Tag is a fast, no-signup QR studio. Pick a type, customize the code, and download a scan-ready PNG. The live preview updates as you type.

**Live app:** [https://pixel-tag.lovable.app/](https://pixel-tag.lovable.app/)

## Features

- Eight QR types: website URL, text, Wi-Fi, email, phone, contact card, SMS, and WhatsApp
- Live preview
- QR readability checker: automatically measures color contrast and decodes the final image, including its center logo and frame. Low contrast (below 4.5:1), inverted colors, failed decoding, or unavailable checks trigger a warning before PNG/JPG/SVG downloads, PDF export, or image copying. You can keep editing or continue anyway. JPG checks use the converted image; PDF checks use the print-resolution image; SVG checks use the matching raster preview. Checks run on your device and do not guarantee real-world scanning—test with a phone before printing. Batch exports are not checked.
- Custom QR color and background color, including hex values
- Size options: Small (192px), default (320×320), and Large (512px)
- Error-correction / quality picker: Low (~7%), Medium (~15%), High (~25%), Max (~30%)
- Optional center logo: upload an image to place inside the code (quality is locked to Max while a logo is added, with a wider quiet zone and a compact logo area so scanner apps read it reliably)
- Frames: add a "SCAN ME" style caption below the code (Caption, Label, or Box style) with your own text up to 20 characters, in the QR and background colors; included in the preview, every download, copied image, and recent codes
- Download as PNG, JPG, or SVG (SVG keeps the center logo embedded and scales to any size)
- PDF print sheets: business card (85 × 55 mm), A6 flyer (105 × 148 mm), or A4 sticker sheet with 12 copies of the current code; includes your colors, center logo, and caption frame without stretching. Uses a 1024px QR image independently of the image-size setting. Print at actual size / 100% to preserve the intended dimensions.
- Copy the QR image straight to the clipboard
- Recent codes: the last 8 downloaded codes are saved on your device only; each size, quality, color, content, and center-logo combination is kept separately, with the logo visible in its preview and restored when selected; tracked website codes appear with their original link and a picture of the original (untracked) code; restoring a code always starts with Track scans turned off
- Batch generation: upload multiple CSV files (combined up to 500 rows) and download every code as a ZIP of PNG or SVG files. Use a `content` column with an optional `name` column; without `content`, all columns in each row are combined. Batch styling and an example QR preview appear while at least one CSV is loaded; the `https://example.com` preview reflects the selected style and is not included in the download. Batch has its own colors, size, quality, center logo, frame, caption, and styling reset, independent of the main generator. Defaults are 320px, Medium quality, and no logo or frame; logos force Max quality. Changing batch styling or files requires regenerating the ZIP; changing main styling does not. Batch codes keep each CSV row’s original content and do not use scan tracking
- Copy the entered content
- Clear all fields
- Input validation (URL, Wi-Fi, email, phone, contact card, SMS, and WhatsApp)
- Dark and light mode
- Responsive layout: the centered introduction, stats, Recent codes, and generator stay stacked in the same order on phones, small desktop windows, and large desktop screens; the main content expands up to 1600px on wide displays instead of staying narrow in the center, while color fields and QR buttons adapt to their available space without clipping
- SEO metadata, sitemap, and Open Graph image
- No account required

## QR types

| Type | What it encodes |
| --- | --- |
| Website URL | A valid web address |
| Text | Any note or message |
| Wi-Fi | Network name, password, and security type |
| Email | Address, subject, and body |
| Phone | A phone number |
| Contact | Name, phone, email, company, and website (vCard) |
| SMS | Phone number with an optional pre-written message |
| WhatsApp | WhatsApp number with an optional pre-written message |

Higher error correction helps if the code is printed small or partly covered. It also makes the pattern denser, so keep strong contrast between the QR color and the background.

## Tech stack

Built with [Lovable](https://lovable.dev) on the TanStack Start template.

- [TanStack Start](https://tanstack.com/start) and [TanStack Router](https://tanstack.com/router) for file-based routing
- React 19 and TypeScript
- Vite
- Tailwind CSS 4 and Radix UI
- [`qrcode`](https://github.com/soldair/node-qrcode) for code generation
- `jsqr` for browser-only, lazy-loaded image decoding
- Zod for validation

Routes live in `src/routes`. The app shell is `src/routes/__root.tsx`, and the generator page is `src/routes/index.tsx`.

## Getting started

You need Node.js and npm. [nvm](https://github.com/nvm-sh/nvm) is a simple way to install them.

```bash
git clone https://github.com/Alapipapi-Main/pixel-tag.git
cd pixel-tag
npm install
npm run dev
```

Then open the local URL printed in the terminal.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Production build |
| `npm run build:dev` | Development-mode build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |
| `npm run format` | Format with Prettier |

A `bun.lock` file is also in the repo, so Bun can be used if you prefer it.

## Project layout

```text
public/          static assets and sitemap
src/assets/      images, including the logo
src/components/  UI components
src/routes/      file-based routes
src/styles.css   global styles
```

## Contributing

Issues and small pull requests are welcome, especially around scan reliability, contrast, and the Wi-Fi and email forms.

1. Fork the repository.
2. Create a branch for your change.
3. Open a pull request describing what changed and how to test it.

Changes pushed to `main` sync back into Lovable.

## Scan tracking

**Update 13 — Scan analytics:** the Scans page includes Today, Last 7 days, Last 30 days, and All time filters. Date windows use the viewer's local timezone and include today; Refresh advances the current snapshot. Counts, last scan, country/device breakdowns, and **Export CSV** all use the selected period, while all tracked links remain listed. CSV includes every matching scan (UTC timestamp, country, device, slug), newest first, with spreadsheet-safe escaping and UTF-8 encoding. Export is disabled while loading, on errors, or when there are no matching scans. Reads are paginated so the database's per-response limit cannot silently truncate totals or exports. No account is required.

For Website URL codes, turn on **Track scans** to encode a short `/r/<code>` link instead of the URL. Each scan is counted (country and device type) and then redirected to the destination. The **Scan dashboard** (`/scans`) lists the tracked links made on this device with total scans, last scan, country and device breakdowns, copy, edit, and delete. **Edit destination** accepts a valid HTTP or HTTPS address and changes where future scans go without changing the short link, requiring a new QR code, or losing any scan history. No account is needed: links are tied to a random device key saved in the browser, so clearing site data hides them from the dashboard (printed codes keep working).

A tracked link is only saved to the dashboard when the code is downloaded or copied while **Track scans** is on. Only real scans are counted: the QR code itself carries a scan marker (`?s=1`), so opening or clicking the copied short link does not add a scan. A scan is added only when the person actually opens the scanned link in their browser — a short “Opening link…” page confirms the visit and then forwards to the destination, so link previews that scanner and chat apps load in the background are not counted.

