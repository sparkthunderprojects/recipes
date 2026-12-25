"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE } from "@/lib/config";
import { useKitchen } from "./KitchenProvider";

export function Header() {
  const path = usePathname();
  const { kitchen, user, syncError } = useKitchen();
  const nav: [string, string, number?][] = [
    ["/recipes", "Recipes"], ["/kitchen", "My kitchen"], ["/plan", "Meal plan"],
    ["/list", "Shopping", kitchen.list.length], ["/saved", "Saved", kitchen.saved.length],
  ];
  return (
    <header className="header">
      <div className="wrap header-row">
        <Link href="/" className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt={SITE.name} width={720} height={234} />
        </Link>
        {path === "/" ? <span className="header-gap" /> : <form action="/recipes" role="search" className="header-search">
          <input type="search" name="q" placeholder="Search recipes or ingredients" aria-label="Search recipes" />
          <button type="submit">Search</button>
        </form>}
        <Link href="/account" className="account-link">{user ? "Account" : "Sign in"}</Link>
      </div>
      <nav className="wrap nav" aria-label="Main">
        {nav.map(([href, label, count]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
            {label}{!!count && <span className="count">{count}</span>}
          </Link>
        ))}
      </nav>
      {syncError && <p className="wrap sync-error" role="alert">Your changes are saved on this device but could not sync. They will retry on your next change.</p>}
    </header>
  );
}
