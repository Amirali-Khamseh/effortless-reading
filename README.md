# Effortless Reading

Upload a PDF, read it in a clean, distraction-free view, and listen to it with
free text-to-speech that runs entirely in your browser.

## Features

- **Private by design.** PDFs are opened on your device and never uploaded.
- **Faithful pages.** Pages render exactly as published, including code,
  images and diagrams, with page numbers, zoom and selectable text.
- **Free text-to-speech.** Reads the document aloud with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M),
  an open-weight model that runs in your browser, highlighting each sentence
  as it is read. Running headers, page numbers and code listings are skipped.
  No API keys or servers: the model (about 326 MB with WebGPU, 92 MB without)
  is downloaded once from Hugging Face and cached by the browser.

## Roadmap

- [x] PDF upload and page viewer
- [ ] Reading mode (light/sepia/dark themes, outline, resume position)
- [x] Text-to-speech with sentence highlighting
- [ ] Local library

## Getting started

Requires Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

| Command         | Description                |
| --------------- | -------------------------- |
| `npm run dev`   | Start the dev server       |
| `npm run build` | Build for production       |
| `npm run start` | Serve the production build |
| `npm run lint`  | Lint the code              |
| `npm test`      | Run unit tests             |

## Built with

[Next.js](https://nextjs.org), [TypeScript](https://www.typescriptlang.org),
[Tailwind CSS](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com),
[Material Symbols](https://fonts.google.com/icons), [PDF.js](https://mozilla.github.io/pdf.js/)
and [Kokoro](https://github.com/hexgrad/kokoro) via [kokoro-js](https://www.npmjs.com/package/kokoro-js).

## Contributing

Issues and pull requests are welcome. For larger changes, please open an issue
first to discuss the approach.

## License

[MIT](./LICENSE)
