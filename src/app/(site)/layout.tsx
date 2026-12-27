import { ViewTransition } from "react";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="overflow-x-clip">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:text-cream">
        Skip to content
      </a>
      <SiteHeader />
      <ViewTransition default="page">
        <main id="main" className="min-h-[70dvh]">{children}</main>
      </ViewTransition>
      <SiteFooter />
    </div>
  );
}
