export function SiteFooter() {
  return (
    // An open document gets this space.
    <footer className="shrink-0 border-t group-has-data-reader/app:hidden">
      <p className="text-muted-foreground flex h-12 items-center justify-center px-6 text-sm">
        Made with&nbsp;
        <span role="img" aria-label="love">
          ❤️
        </span>
        &nbsp;by&nbsp;
        <a
          href="https://www.amir-khamseh.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-foreground font-medium underline-offset-4 hover:underline"
        >
          Amir
        </a>
      </p>
    </footer>
  );
}
