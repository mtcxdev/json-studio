# JSON Studio

A privacy-first browser toolkit for working with JSON, YAML and CSV. No backend, account or analytics.

**Hosted app:** https://json-studio-1z0.pages.dev/ (Cloudflare Pages).

## Architecture

**Runtime:** Static React + TypeScript browser app.

`src/App.tsx` owns UI state; `src/core/json.js` and `operations.ts` implement transformations, and `src/worker.ts` isolates processing. Vite builds static files into dist/. No server-side data processing.

## Capabilities

Format and inspect JSON, compare documents, convert YAML/CSV, validate schemas and export results locally.

## Get started

```sh
git clone https://github.com/mtcxdev/json-studio.git
cd json-studio
npm install
npm run dev
```

## Development

```sh
npm install
npm test
npm run dev
npm run build
```

The static output is in `dist/`. Cloudflare Pages can build `main` with `npm run build` and publish `dist/`. The optional manual GitHub Pages workflow is retained.

## Tools

- Formatter: 2/4-space indentation, minify, recursively sort object keys (integer-like keys follow JavaScript enumeration order).
- Tree: expand arrays and objects, copy RFC 6901 JSON Pointer paths (the root pointer is an empty string).
- Compare: added, removed and modified values, with paths. Arrays compare by index, not move detection. Up to 500 changes are shown/exported; counts cover all differences. Value previews truncate long content; exported changes retain complete values.
- Convert: JSON ↔ YAML and JSON ↔ CSV. CSV import preserves strings; export supports a single object or array of records (union of fields), and uses a value column for scalars, mixed arrays and primitive arrays; it serializes nested cells as JSON text and treats null/missing as empty and prefixes formula-like cells for spreadsheet safety. Conversions are not lossless round trips. YAML aliases, custom tags and non-string keys are unsupported.
- Validate: JSON syntax and optional local draft-07 JSON Schema through Ajv. No remote schema resolution or format checking. Strict schema compilation is enabled; not every dialect or extension is supported.

## Limits and privacy

Data is not uploaded or persisted. Only theme and indentation are saved. Inputs are limited to 512 Ki UTF-16 code units, 20,000 nodes and depth 64. Outputs from formatting/conversion are capped at 2 Mi code units. The worker is terminated after five seconds, including schema processing; use trusted schemas and smaller inputs. File imports have a size cap. No content is executed as user code; Ajv compiles schemas internally. Native JSON parsing uses JavaScript number precision, rejects non-finite/unsafe integer results, rounds other decimals and uses the last value for duplicate object keys. Do not use it for lossless financial or cryptographic data. CSV formula escaping reduces common spreadsheet injection risk but does not guarantee safety in every spreadsheet.

The pure JSON core is tested with Node's built-in runner. Hosted test and build CI has passed; full browser and broader integration verification remain release gates.

MIT licensed.

## Support development

This project is MIT licensed. All implemented functionality is available without a donation, paid tier or license check. If it helps you, consider [sponsoring mtcxdev on GitHub](https://github.com/sponsors/mtcxdev) to support maintenance, documentation and future improvements. Sponsorship is entirely optional.
