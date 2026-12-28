import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { getContact, getFacets } from "@/lib/data/catalog";
import { whatsappLink } from "@/lib/site";
import { InstagramIcon, WhatsAppIcon } from "./icons";

export async function SiteFooter() {
  const [{ whatsappNumber, instagram }, { characters }] = await Promise.all([getContact(), getFacets()]);
  const hasCredits = characters.some((c) => c.photos.some((p) => p.credit));
  return (
    <footer className="mt-24 bg-ink text-cream">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <Logo className="h-14" />
          <p className="mt-3 text-cream/85">Character collectibles and Japanese lifestyle goods, online and at bazaars.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-1 font-bold">
          <Link href="/catalog" className="py-2 hover:underline">Shop all</Link>
          <Link href="/catalog?availability=ready" className="py-2 hover:underline">Ready Stock</Link>
          <Link href="/catalog?availability=preorder" className="py-2 hover:underline">Pre-order</Link>
          {whatsappNumber && (
            <a href={whatsappLink(whatsappNumber, "Hi Trinketism!")} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 py-2 hover:underline">
              <WhatsAppIcon /> WhatsApp
            </a>
          )}
          {instagram && (
            <a href={`https://www.instagram.com/${instagram}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 py-2 hover:underline">
              <InstagramIcon /> @{instagram}
            </a>
          )}
        </nav>
      </div>
      <p className="mx-auto max-w-6xl border-t border-cream/20 px-4 py-5 text-sm text-cream/75 sm:px-6">
        Characters and trademarks belong to their respective owners.
        {hasCredits && <> <Link href="/credits" className="underline underline-offset-2 hover:text-cream">Photo credits</Link></>}
      </p>
    </footer>
  );
}
