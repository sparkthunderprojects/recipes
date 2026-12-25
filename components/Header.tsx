"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SITE } from "@/lib/config";
import { useKitchen } from "./KitchenProvider";

export function Header() {
  const path = usePathname();
  const { kitchen, user, syncError } = useKitchen();
  const nav: [string, string, number?][] = [
    ["/recipes", "Recipes"], ["/kitchen", "My kitchen"], ["/plan", "Meal plan"],
    ["/list", "Shopping", kitchen.list.length], ["/saved", "Saved", kitchen.saved.length],
  ];
  const [open, setOpen] = useState(false);
  // Close the phone menu on arriving at a new page.
  useEffect(() => setOpen(false), [path]);
  const total = kitchen.list.length + kitchen.saved.length;
  return (
    <header className={path === "/" ? "header over" : "header"} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      <div className="wrap header-row">
        <Link href="/" className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/site/logo.png" alt={SITE.name} width={720} height={234} />
        </Link>
        <nav id="main-menu" className={open ? "nav open" : "nav"} aria-label="Main">
          {nav.map(([href, label, count]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined} onClick={() => setOpen(false)}>
              {label}{!!count && <span className="count">{count}</span>}
            </Link>
          ))}
        </nav>
        {path !== "/" && (
          <form action="/recipes" role="search" className="header-search">
            <input type="search" name="q" placeholder="Search recipes" aria-label="Search recipes" />
            <button type="submit">Search</button>
          </form>
        )}
        <Link href="/account" className="account-link">{user ? "Account" : "Sign in"}</Link>
        <button type="button" className="menu-button" aria-expanded={open} aria-controls="main-menu" onClick={() => setOpen((o) => !o)}>
          {open ? "Close" : "Menu"}{!open && total > 0 && <span className="count">{total}</span>}
        </button>
      </div>
      {syncError && <p className="wrap sync-error" role="alert">Your changes are saved on this device but could not sync. They will retry on your next change.</p>}
    </header>
  );
}
