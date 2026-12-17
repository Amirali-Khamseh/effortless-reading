import type { Metadata } from "next";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { LockIcon } from "@/components/icons";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";

// The README shows the same screenshots.
import epubContentsScreenshot from "../../../docs/screenshots/epub-contents.png";
import libraryScreenshot from "../../../docs/screenshots/library.png";
import readAloudScreenshot from "../../../docs/screenshots/read-aloud.png";

export const metadata: Metadata = {
  title: "About this project · Effortless Reading",
  description: "What Effortless Reading is, which books it can open and how to use it.",
};

const REPO_URL = "https://github.com/Amirali-Khamseh/effortless-reading";

const LINK =
  "text-primary decoration-primary/40 hover:decoration-primary font-medium underline underline-offset-4";

export default function AboutPage() {
  return (
    <div className="group/app flex min-h-dvh flex-col">
      <SiteHeader current="/about" className="bg-background sticky top-0 z-10" />
      <main className="flex-1 px-6 py-12 sm:py-16">
        <article className="mx-auto flex max-w-2xl flex-col gap-16 leading-7">
          <section className="flex flex-col gap-5">
            <h1 className="text-4xl font-semibold tracking-tight text-balance">
              About this project
            </h1>
            <p className="text-lg leading-8">
              Effortless Reading lets your book read itself. Open a book, press play, and a
              natural-sounding voice reads it to you while the sentence being read is highlighted
              and the page scrolls along with it.
            </p>
            <p className="text-muted-foreground">
              Everything happens in your browser. There&apos;s no account, no server and no
              upload: books stay on your device, and the voice is generated on your own computer
              by an open-weight model. The app is free and{" "}
              <ExternalLink href={REPO_URL}>open source</ExternalLink>.
            </p>
            <Screenshot
              src={readAloudScreenshot}
              alt="A PDF being read aloud, with the current sentence highlighted"
              eager
            />
          </section>

          <Section title="What you can open">
            <ul className="grid gap-4 sm:grid-cols-2">
              <Card title="PDF and EPUB files">
                Up to 200 MB, such as ebooks, papers, reports and manuals.
              </Card>
              <Card title="PDFs with real text">
                Pages always display as published, but only text stored in the file can be read
                aloud. A scanned book that is just pictures of pages can be viewed but not
                listened to.
              </Card>
              <Card title="DRM-free EPUBs">
                Books locked with DRM, as many store-bought ones are, can&apos;t be opened.{" "}
                <ExternalLink href="https://www.gutenberg.org">Project Gutenberg</ExternalLink> and{" "}
                <ExternalLink href="https://standardebooks.org">Standard Ebooks</ExternalLink>, for
                example, offer thousands of free, DRM-free books.
              </Card>
              <Card title="No passwords">
                Remove a PDF&apos;s password before opening it.
              </Card>
            </ul>
            <p className="bg-muted flex gap-3 rounded-xl p-4 text-sm leading-6">
              <LockIcon className="text-primary size-5 shrink-0" />
              <span>
                &ldquo;Uploading&rdquo; a book only opens it in your browser tab. The file is never
                sent anywhere.
              </span>
            </p>
          </Section>

          <Section title="How to use it">
            <p className="text-muted-foreground">
              Everything happens on the{" "}
              <Link href="/" className={LINK}>
                Read
              </Link>{" "}
              tab.
            </p>
            <ol className="flex flex-col gap-10">
              <Step number={1} title="Set up a library (optional)">
                <p>
                  In Chrome or Edge, select <strong>Choose a folder</strong> and pick a folder on
                  your computer. Every book you open is copied there and listed on the{" "}
                  <strong>Read</strong> tab, so you can reopen it with one click. The delete button
                  next to a book removes the file from that folder for good.
                </p>
                <p>
                  On a later visit the browser may ask to use the folder again; select{" "}
                  <strong>Open library</strong> to allow it.
                </p>
              </Step>
              <Step number={2} title="Open a book">
                <p>
                  Drag a PDF or EPUB onto the page, or select <strong>Upload your book</strong> and
                  choose one.
                </p>
                <Screenshot
                  src={libraryScreenshot}
                  alt="The start page with a library of three books"
                />
              </Step>
              <Step number={3} title="Read">
                <p>
                  For a PDF, move between pages with the arrows or type a page number, and set the
                  zoom. For an EPUB, jump to a chapter from the <strong>Contents</strong> menu and
                  change the text size.
                </p>
                <p>
                  Press <Kbd>F</Kbd> or the full-screen button for focus mode, which hides
                  everything but the book, and <Kbd>Esc</Kbd> to leave it. The buttons in the top
                  right switch to the dark theme and turn on a blue light filter for reading at
                  night.
                </p>
                <Screenshot
                  src={epubContentsScreenshot}
                  alt="An EPUB with its table of contents open"
                />
              </Step>
              <Step number={4} title="Listen">
                <p>
                  Press play in the bar at the bottom. The first time, the voice is downloaded
                  (you&apos;ll see the progress); after that it starts right away. Reading begins
                  with the first sentence on screen.
                </p>
                <ul className="marker:text-primary flex list-disc flex-col gap-2 pl-5">
                  <li>
                    While reading, the page follows the voice and scrolling is locked, as the
                    padlock shows. Pause to scroll freely.
                  </li>
                  <li>
                    Click any sentence to jump to it, or skip back and forward one sentence at a
                    time.
                  </li>
                  <li>
                    Pick a speed from 0.75× to 2× and one of nine English voices, with US or UK
                    accents. Your choices are remembered.
                  </li>
                  <li>
                    Speech is fastest in a browser with WebGPU, such as a recent Chrome or Edge.
                    Elsewhere it still works, more slowly.
                  </li>
                </ul>
              </Step>
              <Step number={5} title="Come back later">
                <p>
                  Close the book with the × button. When you open it again, it picks up where you
                  left off.
                </p>
              </Step>
            </ol>
          </Section>

          <Section title="How it works">
            <dl className="flex flex-col gap-6">
              <Detail title="Your books stay with you">
                Books are opened on your device and never uploaded. A library is an ordinary
                folder on your computer, and your settings and the place you stopped in each book
                are saved only in this browser.
              </Detail>
              <Detail title="Faithful pages">
                PDF pages render exactly as published, including code, images and diagrams, with
                selectable text. EPUBs reflow to fit the screen with the book&apos;s own styling.
              </Detail>
              <Detail title="A voice that runs on your computer">
                Read aloud uses{" "}
                <ExternalLink href="https://huggingface.co/hexgrad/Kokoro-82M">Kokoro</ExternalLink>,
                an open-weight text-to-speech model, and skips running headers, page numbers and
                code listings. The model (about 326 MB with WebGPU, 92 MB without) is downloaded
                once from Hugging Face and cached by the browser. There are no API keys and no
                servers.
              </Detail>
            </dl>
          </Section>

          <Section title="Open source">
            <p>
              Effortless Reading is free and open source under the MIT license. The code is{" "}
              <ExternalLink href={REPO_URL}>on GitHub</ExternalLink>, where issues and pull
              requests are welcome.
            </p>
            <p className="text-muted-foreground">
              Built with <ExternalLink href="https://nextjs.org">Next.js</ExternalLink>,{" "}
              <ExternalLink href="https://www.typescriptlang.org">TypeScript</ExternalLink>,{" "}
              <ExternalLink href="https://tailwindcss.com">Tailwind CSS</ExternalLink>,{" "}
              <ExternalLink href="https://ui.shadcn.com">shadcn/ui</ExternalLink>,{" "}
              <ExternalLink href="https://fonts.google.com/icons">Material Symbols</ExternalLink>,{" "}
              <ExternalLink href="https://mozilla.github.io/pdf.js/">PDF.js</ExternalLink>,{" "}
              <ExternalLink href="https://github.com/101arrowz/fflate">fflate</ExternalLink> and{" "}
              <ExternalLink href="https://github.com/hexgrad/kokoro">Kokoro</ExternalLink> via{" "}
              <ExternalLink href="https://www.npmjs.com/package/kokoro-js">kokoro-js</ExternalLink>.
            </p>
          </Section>

          <div className="flex flex-col items-center gap-4 rounded-xl border p-8 text-center">
            <p className="text-lg font-semibold">Ready to listen to a book?</p>
            <Link href="/" className={buttonVariants({ size: "lg", className: "px-4" })}>
              Open a book
            </Link>
          </div>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-6">
      <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-1.5 rounded-xl border p-5">
      <h3 className="font-semibold">{title}</h3>
      <p className="text-muted-foreground text-sm leading-6">{children}</p>
    </li>
  );
}

function Step({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4">
      <span
        aria-hidden
        className="bg-primary/10 text-primary flex size-8 items-center justify-center rounded-full text-sm font-semibold"
      >
        {number}
      </span>
      <div className="flex flex-col gap-3">
        <h3 className="text-lg leading-8 font-semibold">{title}</h3>
        {children}
      </div>
    </li>
  );
}

function Detail({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="font-semibold">{title}</dt>
      <dd className="text-muted-foreground">{children}</dd>
    </div>
  );
}

function Screenshot({
  src,
  alt,
  eager,
}: {
  src: StaticImageData;
  alt: string;
  /** For the first screenshot, which is on screen as the page opens. */
  eager?: boolean;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      // The article is at most 42rem wide, inside 1.5rem of padding on each side.
      sizes="(min-width: 45rem) 42rem, calc(100vw - 3rem)"
      placeholder="blur"
      loading={eager ? "eager" : undefined}
      className="h-auto w-full rounded-xl border shadow-sm"
    />
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="bg-muted rounded border px-1.5 py-0.5 font-mono text-xs">{children}</kbd>
  );
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={LINK}>
      {children}
    </a>
  );
}
