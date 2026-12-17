import Link from "next/link";

import { cn } from "cn";

import { BlueLightFilter } from "@/components/blue-light-filter";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";

const TABS = [
  { href: "/", label: "Read" },
  { href: "/about", label: "About this project" },
] as const;

type SiteHeaderProps = {
  /** The page being shown, whose tab is marked as current. */
  current: (typeof TABS)[number]["href"];
  className?: string;
};

export function SiteHeader({ current, className }: SiteHeaderProps) {
  return (
    <header
      className={cn(
        // On short screens (a phone held sideways) an open document gets this space.
        "shrink-0 border-b [@media(height<30rem)]:group-has-data-reader/app:hidden",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2.5 px-6">
        <div className="flex h-14 items-center gap-2.5">
          <Logo className="h-6 w-auto" />
          <span className="font-semibold tracking-tight">Effortless Reading</span>
        </div>
        {/* On phones the tabs wrap onto a row of their own. An open document hides them. */}
        <nav
          aria-label="Main"
          className="order-last -ml-3 flex h-11 basis-full group-has-data-reader/app:hidden sm:order-none sm:ml-3 sm:h-14 sm:basis-auto"
        >
          {TABS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={href === current ? "page" : undefined}
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 aria-[current=page]:text-foreground aria-[current=page]:after:bg-primary relative inline-flex items-center rounded-md px-3 text-sm font-medium transition-colors outline-none after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full focus-visible:ring-3 focus-visible:ring-inset"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex h-14 items-center gap-1">
          <BlueLightFilter />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
