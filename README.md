# Effortless Reading

Open a PDF or EPUB, read it in a clean, distraction-free view, and listen to it
with free text-to-speech that runs entirely in your browser.

![A PDF being read aloud, with the current sentence highlighted](docs/screenshots/read-aloud.png)

## About this project

Effortless Reading lets your book read itself. Open a book, press play, and a
natural-sounding voice reads it to you while the sentence being read is
highlighted and the page scrolls along with it.

Everything happens in your browser. There's no account, no server and no
upload: books stay on your device, and the voice is generated on your own
computer by an open-weight model. The app is free and open source.

### What you can open

- **PDF and EPUB files** up to 200 MB, such as ebooks, papers, reports and
  manuals.
- **PDFs with real text.** Pages always display as published, but only text
  stored in the file can be read aloud. A scanned book that is just pictures of
  pages can be viewed but not listened to.
- **DRM-free EPUBs.** Books locked with DRM, as many store-bought ones are,
  can't be opened. [Project Gutenberg](https://www.gutenberg.org) and
  [Standard Ebooks](https://standardebooks.org), for example, offer thousands
  of free, DRM-free books.
- **No passwords.** Remove a PDF's password before opening it.

"Uploading" a book only opens it in your browser tab. The file is never sent
anywhere.

### How to use it

1. **Set up a library (optional).** In Chrome or Edge, select **Choose a
   folder** and pick a folder on your computer. Every book you open is copied
   there and listed on the start page, so you can reopen it with one click.
   The delete button next to a book removes the file from that folder for
   good. On a later visit the browser may ask to use the folder again; select
   **Open library** to allow it.
2. **Open a book.** Drag a PDF or EPUB onto the page, or select **Upload your
   book** and choose one.

   ![The start page with a library of three books](docs/screenshots/library.png)

3. **Read.** For a PDF, move between pages with the arrows or type a page
   number, and set the zoom. For an EPUB, jump to a chapter from the
   **Contents** menu and change the text size. Press <kbd>F</kbd> or the
   full-screen button for focus mode, which hides everything but the book, and
   <kbd>Esc</kbd> to leave it. The buttons in the top right switch to the dark
   theme and turn on a blue light filter for reading at night.

   ![An EPUB with its table of contents open](docs/screenshots/epub-contents.png)

4. **Listen.** Press play in the bar at the bottom. The first time, the voice
   is downloaded (you'll see the progress); after that it starts right away.
   Reading begins with the first sentence on screen.
   - While reading, the page follows the voice and scrolling is locked, as the
     padlock shows. Pause to scroll freely.
   - Click any sentence to jump to it, or skip back and forward one sentence
     at a time.
   - Pick a speed from 0.75× to 2× and one of nine English voices, with US or
     UK accents. Your choices are remembered.
   - Speech is fastest in a browser with WebGPU, such as a recent Chrome or
     Edge. Elsewhere it still works, more slowly.
5. **Come back later.** Close the book with the × button. When you open it
   again, it picks up where you left off.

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

## Roadmap

- [x] PDF upload and page viewer
- [x] EPUB support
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
[Material Symbols](https://fonts.google.com/icons), [PDF.js](https://mozilla.github.io/pdf.js/),
[fflate](https://github.com/101arrowz/fflate) and [Kokoro](https://github.com/hexgrad/kokoro) via [kokoro-js](https://www.npmjs.com/package/kokoro-js).

## Contributing

Issues and pull requests are welcome. For larger changes, please open an issue
first to discuss the approach.

## License

[MIT](./LICENSE)
