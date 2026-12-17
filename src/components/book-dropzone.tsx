"use client";

import { useRef, useState } from "react";

import { cn } from "cn";

import { UploadFileIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ACCEPTED_FILES } from "@/lib/book-files";

type BookDropzoneProps = {
  onFile: (file: File) => void;
  /** Where the book goes once opened, under the size limit. */
  hint?: string;
  disabled?: boolean;
  className?: string;
};

export function BookDropzone({
  onFile,
  hint = "Opened on your device, never uploaded.",
  disabled,
  className,
}: BookDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  // Counts nested dragenter/dragleave pairs so child elements don't cause flicker.
  const dragDepth = useRef(0);
  const [isDragging, setIsDragging] = useState(false);

  const hasFiles = (event: React.DragEvent) =>
    Array.from(event.dataTransfer.types).includes("Files");

  return (
    <div
      className={cn(
        "flex w-full flex-col items-center gap-4 rounded-xl border-2 border-dashed p-10 transition-colors",
        isDragging ? "border-primary bg-muted" : "border-border",
        disabled && "pointer-events-none opacity-60",
        className,
      )}
      onDragEnter={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        dragDepth.current += 1;
        setIsDragging(true);
      }}
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setIsDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        dragDepth.current = 0;
        setIsDragging(false);
        const file = event.dataTransfer.files[0];
        if (file && !disabled) onFile(file);
      }}
    >
      <UploadFileIcon className="text-muted-foreground size-10" />
      <div className="flex flex-col gap-1">
        <p className="font-medium">
          {isDragging ? "Drop your book here" : "Drag and drop a PDF or EPUB"}
        </p>
        <p className="text-muted-foreground text-sm">
          Up to 200 MB. {hint}
        </p>
      </div>
      <Button
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="text-white"
      >
        Upload your book
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_FILES}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Reset so choosing the same file again still fires onChange.
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </div>
  );
}
