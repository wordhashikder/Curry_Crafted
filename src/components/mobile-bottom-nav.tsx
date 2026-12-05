"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Icon, cx } from "./ui";

/* Fixed bottom navigation for phones and tablets (below the lg breakpoint, where the desktop nav is hidden).
   Same sections and routes as the desktop navigation in header.tsx, minus Frozen (removed from this bar at Toufiq's request; the Frozen page and desktop link are unchanged). Desktop navigation is untouched. */
const TABS = [
  { href: "/", label: "Home", icon: "home-outline" },
  { href: "/shop", label: "Menu", icon: "utensils" },
  { href: "/collect", label: "Collect", icon: "store" },
  { href: "/chilled", label: "Chilled", icon: "drop" },
  { href: "/bundles", label: "Meal Bundles", icon: "box" },
  { href: "/our-story", label: "Our Story", icon: "book" },
];

// Same rule as the desktop nav; product pages also count as part of the Menu.
const isActive = (href: string, pathname: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href) || (href === "/shop" && pathname.startsWith("/products/"));

// The checkout keeps its distraction-free layout (and its pay button stays uncovered).
const HIDDEN_ON = ["/checkout"];

export function MobileBottomNav() {
  const pathname = usePathname();
  const hidden = HIDDEN_ON.some((p) => pathname === p);

  // Tell the page to reserve room for the bar (see globals.css) only while it is shown.
  useEffect(() => {
    if (hidden) return;
    document.body.setAttribute("data-bottom-nav", "");
    return () => document.body.removeAttribute("data-bottom-nav");
  }, [hidden]);

  if (hidden) return null;

  return (
    <nav aria-label="Mobile" className="mobile-bottom-nav on-dark fixed inset-x-0 bottom-0 z-40 border-t border-gold/25 bg-forest text-cream shadow-[0_-10px_30px_-14px_rgba(0,0,0,0.55)] lg:hidden">
      <ul className="mx-auto grid h-16 max-w-3xl grid-cols-6">
        {TABS.map((tab) => {
          const active = isActive(tab.href, pathname);
          return (
            <li key={tab.href} className="min-w-0">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative flex h-full flex-col items-center gap-1 px-0.5 pt-2.5 text-center text-[0.58rem] font-semibold leading-[1.1] min-[375px]:text-[0.62rem] sm:gap-1.5 sm:text-[0.7rem] transition-colors",
                  active ? "text-gold" : "text-cream/70 hover:text-gold",
                )}
              >
                <span aria-hidden="true" className={cx("absolute inset-x-1.5 top-0 h-[3px] rounded-b-full bg-gold transition-opacity sm:inset-x-4", active ? "opacity-100" : "opacity-0")} />
                <Icon name={tab.icon} className="h-5 w-5 flex-none sm:h-[1.35rem] sm:w-[1.35rem]" />
                <span className="max-w-full break-words">{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
