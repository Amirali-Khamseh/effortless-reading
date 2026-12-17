import { ReaderApp } from "@/components/reader-app";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function Home() {
  return (
    <div className="group/app flex h-dvh flex-col">
      <SiteHeader current="/" />
      <ReaderApp />
      <SiteFooter />
    </div>
  );
}
