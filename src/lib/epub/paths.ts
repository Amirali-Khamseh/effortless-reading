/**
 * Links inside an EPUB are relative URLs between files in the archive. They
 * are resolved against a made-up origin so the URL parser does the work.
 */
const ORIGIN = "https://book.invalid";

/** A file in the archive and an optional place in it. */
export type Target = { path: string; fragment: string | null };

/** Whether an href leaves the book (`https:`, `mailto:`, and the like). */
export function isExternal(href: string) {
  return /^[a-z][a-z\d+.-]*:/i.test(href.trim());
}

function decode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Resolves an href found in the archive file `from`, or returns null if it
 * points outside the book.
 */
export function resolveHref(from: string, href: string): Target | null {
  if (isExternal(href)) return null;
  const base = `${ORIGIN}/${from.split("/").map(encodeURIComponent).join("/")}`;
  let url: URL;
  try {
    url = new URL(href.trim(), base);
  } catch {
    return null;
  }
  // "//host/path" is a link to another site.
  if (url.origin !== ORIGIN) return null;
  return {
    path: decode(url.pathname.slice(1)),
    fragment: url.hash.length > 1 ? decode(url.hash.slice(1)) : null,
  };
}

/** Decodes an archive file as text, honoring a byte order mark or XML encoding declaration. */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 200));
  const declared = /^\s*<\?xml[^>]*encoding\s*=\s*["']([\w.:-]+)["']/i.exec(head)?.[1];
  try {
    return new TextDecoder(declared ?? "utf-8").decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}
