<h1 align="center">I hate reading books, so I make them read themselves</h1>

I couldn't find a product that shows the text of a book while narrating it
(FREEEEEEEEEEEE, of course), so I made one, and you can use it too.

## Effortless Reading

Open a PDF or EPUB, read it in a clean, distraction-free view, and listen to it
with free text-to-speech that runs entirely in your browser.

## Features

- **Private by design.** Books are opened on your device and never uploaded.
- **Faithful pages.** PDF pages render exactly as published, including code,
  images and diagrams, with page numbers, zoom and selectable text.
- **EPUB books.** EPUBs reflow to fit the screen with the book's own styling,
  a table of contents and adjustable text size. Books with DRM aren't supported.
- **Free text-to-speech.** Reads the document aloud with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M),
  an open-weight model that runs in your browser, highlighting each sentence
  as it is read. Running headers, page numbers and code listings are skipped.
  No API keys or servers: the model (about 326 MB with WebGPU, 92 MB without)
  is downloaded once from Hugging Face and cached by the browser.
- **Your library.** Keep your books in a folder on your computer and open them
  from the start page (Chrome and Edge).
- **Easy on the eyes.** Dark theme, a blue light filter and a focus mode that
  hides everything but the page. Books reopen where you left off.
- **Safe to open.** Scripts in a book never run, and a book can't load
  anything from other sites.

## Roadmap

- [x] PDF upload and page viewer
- [x] EPUB support
- [x] Text-to-speech with sentence highlighting
- [x] Local library
- [x] Dark theme, blue light filter and focus mode
- [x] Resume where you left off
- [ ] Sepia theme
- [ ] PDF outline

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
[Material Symbols](https://fonts.google.com/icons), [PDF.js](https://mozilla.github.io/pdf.js/),
[fflate](https://github.com/101arrowz/fflate) and [Kokoro](https://github.com/hexgrad/kokoro) via [kokoro-js](https://www.npmjs.com/package/kokoro-js).

## Contributing

Issues and pull requests are welcome. For larger changes, please open an issue
first to discuss the approach.

## License

[MIT](./LICENSE)
