import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PDFLinkService } from "pdfjs-dist/web/pdf_viewer.mjs";

/**
 * Some books link to named destinations that the PDF never defines. Packt
 * ebooks, for one, link their index and cross-references to names like "p62"
 * and leave out the table that maps names to pages. PDF.js then logs an error
 * and the link does nothing.
 *
 * In those books "pN" is page N, so a missing "p62" or "page.62" opens page 62.
 * Any other missing name is ignored quietly.
 */
export function pageFromDestinationName(name: string, pageCount: number): number | null {
  const match = /^p(?:age)?[._-]?(\d+)$/i.exec(name);
  if (!match) return null;
  const page = Number(match[1]);
  return page >= 1 && page <= pageCount ? page : null;
}

export function handleMissingDestinations(linkService: PDFLinkService, pdf: PDFDocumentProxy) {
  const goToDestination = linkService.goToDestination.bind(linkService);

  linkService.goToDestination = async (dest) => {
    if (typeof dest !== "string") return goToDestination(dest);

    const explicitDest = await pdf.getDestination(dest).catch(() => null);
    if (explicitDest) return goToDestination(explicitDest);

    const page = pageFromDestinationName(dest, pdf.numPages);
    if (page) linkService.goToPage(page);
  };
}
