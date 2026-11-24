# Effortless Reading

Upload a PDF, read it in a clean, distraction-free view, and listen to it with
free text-to-speech that runs entirely in your browser.

> **Status:** early development. The project scaffold is in place; features land
> one pull request at a time (see the roadmap below).

## Why

- **Free and private.** Text-to-speech uses [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M)
  via [`kokoro-js`](https://www.npmjs.com/package/kokoro-js), an open-weight
  model that runs on your device (WebGPU, with a WASM fallback). No API keys,
  no servers, and your PDFs never leave your machine.
- **Built for reading.** PDF text is reflowed into a comfortable reading view
  instead of fixed pages.

## Roadmap

- [x] Project scaffold (Next.js, TypeScript, Tailwind CSS, shadcn/ui)
- [ ] PDF upload and text extraction
- [ ] Reading mode (typography, light/sepia/dark themes)
- [ ] Text-to-speech with sentence highlighting
- [ ] Local library with reading position (IndexedDB)

## Tech stack

- [Next.js](https://nextjs.org) (App Router) + TypeScript
- [Tailwind CSS](https://tailwindcss.com) v4
- [shadcn/ui](https://ui.shadcn.com) components

## Getting started

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

| Command         | What it does                     |
| --------------- | -------------------------------- |
| `npm run dev`   | Start the dev server             |
| `npm run build` | Build for production             |
| `npm run start` | Serve the production build       |
| `npm run lint`  | Lint the code with ESLint        |

## Contributing

Issues and pull requests are welcome. Please open an issue first for larger
changes so we can agree on the approach.

## License

[MIT](./LICENSE)
