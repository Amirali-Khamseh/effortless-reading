import { Logo } from "@/components/logo";
import { ReaderApp } from "@/components/reader-app";
import { ThemeToggle } from "@/components/theme-toggle";

export default function Home() {
  return (
    <div className="flex h-dvh flex-col">
      <header className="shrink-0 border-b">
        <div className="flex h-14 w-full items-center gap-2.5 px-6">
          <Logo className="h-6 w-auto" />
          <span className="font-semibold tracking-tight">Effortless Reading</span>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>
      </header>
      <ReaderApp />
    </div>
  );
}
