import { BlueLightFilter } from "@/components/blue-light-filter";
import { Logo } from "@/components/logo";
import { ReaderApp } from "@/components/reader-app";
import { ThemeToggle } from "@/components/theme-toggle";

export default function Home() {
  return (
    <div className="group/app flex h-dvh flex-col">
      {/* On short screens (a phone held sideways) an open document gets this space. */}
      <header className="shrink-0 border-b [@media(height<30rem)]:group-has-data-reader/app:hidden">
        <div className="flex h-14 w-full items-center gap-2.5 px-6">
          <Logo className="h-6 w-auto" />
          <span className="font-semibold tracking-tight">Effortless Reading</span>
          <div className="ml-auto flex items-center gap-1">
            <BlueLightFilter />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <ReaderApp />
    </div>
  );
}
