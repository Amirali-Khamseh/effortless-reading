import { BookOpen, FileUp, Headphones } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-2 px-6">
          <BookOpen className="size-5" aria-hidden />
          <span className="font-semibold tracking-tight">Effortless Reading</span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-10 px-6 py-16 text-center">
        <div className="flex max-w-xl flex-col gap-4">
          <h1 className="text-4xl font-semibold tracking-tight text-balance">
            Read PDFs without the clutter. Listen when your eyes need a break.
          </h1>
          <p className="text-muted-foreground text-lg text-pretty">
            Upload a PDF to get a clean reading view with free text-to-speech
            that runs entirely in your browser. Your files never leave your
            device.
          </p>
        </div>

        <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-xl border border-dashed p-10">
          <FileUp className="text-muted-foreground size-10" aria-hidden />
          <p className="text-muted-foreground text-sm">PDF upload is coming soon.</p>
          <Button disabled>Choose a PDF</Button>
        </div>

        <ul className="text-muted-foreground flex flex-wrap justify-center gap-6 text-sm">
          <li className="flex items-center gap-2">
            <BookOpen className="size-4" aria-hidden /> Distraction-free reading
          </li>
          <li className="flex items-center gap-2">
            <Headphones className="size-4" aria-hidden /> Free in-browser TTS
          </li>
        </ul>
      </main>
    </div>
  );
}
