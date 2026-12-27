import type { Metadata, Viewport } from "next";
import { M_PLUS_Rounded_1c, Nunito } from "next/font/google";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const rounded = M_PLUS_Rounded_1c({ weight: ["800"], subsets: ["latin"], variable: "--font-rounded", display: "swap" });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Trinketism | Character collectibles", template: "%s | Trinketism" },
  description:
    "Plushies, keychains, gachapon and Japanese lifestyle goods from Chiikawa, Snoopy, Kirby, Miffy, Sanrio and more. Browse online, ask on WhatsApp, or find our booth.",
  openGraph: { siteName: "Trinketism", type: "website" },
};
export const viewport: Viewport = { themeColor: "#f08f55" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${rounded.variable} ${nunito.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
