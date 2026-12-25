import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { KitchenProvider } from "@/components/KitchenProvider";
import { Header } from "@/components/Header";
import { SITE } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name}: ${SITE.tagline}`, template: `%s | ${SITE.name}` },
  description: "Recipes you can search by what is already in your kitchen, scale to any table and cook step by step.",
  openGraph: { siteName: SITE.name, type: "website" },
  // Kept out of search engines until the owner switches it on.
  robots: process.env.SITE_INDEXING === "true" ? { index: true, follow: true } : { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#02234c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,400..800&family=Newsreader:opsz,wght@6..72,400..600&display=swap" />
      </head>
      <body>
        <a href="#main" className="skip">Skip to content</a>
        <KitchenProvider>
          <Header />
          <main id="main" className="wrap">{children}</main>
          <footer className="footer">
            <div className="wrap">
              <p><b>{SITE.name}</b>. No pop-ups, no life stories before the recipe.</p>
              <p>{SITE.name} is part of the <b>Sparkthunder Interactive</b> family.</p>
              <p><Link href="/ingredients">Ingredients A to Z</Link> <Link href="/submit">Share a recipe</Link> <Link href="/account">Your account</Link></p>
              <p className="hint">Allergen and diet labels are worked out automatically from ingredient text. Always check packet labels if an allergy matters. Calories are estimates.</p>
            </div>
          </footer>
        </KitchenProvider>
      </body>
    </html>
  );
}
