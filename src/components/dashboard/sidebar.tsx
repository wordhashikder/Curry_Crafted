"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { DashboardOrder } from "@/lib/dashboard";
import { isUnread, useDashboardDemo } from "@/lib/dashboard-demo";
import { buildNotifications, type PointsEntry } from "@/lib/dashboard-notifications";
import { cx } from "../ui";

type NavItem = { label: string; href: string; count?: number; badge?: number };

/** Shared dashboard navigation: a card on desktop, a horizontally scrolling tab row on smaller screens. */
export function DashboardSidebar({ orders, history }: { orders: DashboardOrder[]; history: PointsEntry[] }) {
  const pathname = usePathname();
  const { plans, readNotifications } = useDashboardDemo();
  const unread = buildNotifications(orders, history, plans).filter((n, i) => isUnread(n.id, i, readNotifications)).length;
  const orderCount = orders.length;
  const listRef = useRef<HTMLUListElement>(null);

  // On phones and tablets the menu is a horizontal row: keep the current page's tab in view.
  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>("[aria-current=page]");
    if (!list || !active || list.scrollWidth <= list.clientWidth) return;
    list.scrollLeft = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
  }, [pathname]);
  const items: NavItem[] = [
    { label: "Overview", href: "/account" },
    { label: "My orders", href: "/account/orders", count: orderCount },
    { label: "Plans", href: "/account/plans" },
    { label: "Addresses", href: "/account/addresses" },
    { label: "Group orders", href: "/account/group-orders" },
    { label: "Loyalty", href: "/account/rewards" },
    { label: "Refer a friend", href: "/account/refer" },
    { label: "Notifications", href: "/account/notifications", badge: unread },
    { label: "Profile", href: "/account/details" },
  ];

  return (
    <nav aria-label="Account" className="lg:sticky lg:top-24 lg:self-start">
      <ul ref={listRef} className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 md:-mx-10 md:px-10 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:rounded-2xl lg:bg-white lg:p-4 lg:shadow-[0_1px_2px_rgba(15,36,24,0.04),0_10px_30px_-18px_rgba(15,36,24,0.2)]">
        {items.map((item) => {
          const active = item.href === "/account" ? pathname === "/account" : pathname.startsWith(item.href);
          const base =
            "flex h-10 items-center justify-between gap-3 whitespace-nowrap rounded-md px-4 text-[0.9rem] transition-colors lg:h-11 lg:text-[0.95rem]";
          return (
            <li key={item.label} className="flex-none">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  base,
                  active
                    ? "bg-forest font-semibold text-white"
                    : "border border-forest/10 bg-white text-charcoal hover:bg-forest/5 lg:border-0",
                )}
              >
                {item.label}
                {item.badge !== undefined && item.badge > 0 && (
                  <span aria-label={`${item.badge} unread`} className="grid h-5 min-w-5 place-items-center rounded-full bg-[#c0392b] px-1 text-[0.65rem] font-bold tabular-nums text-white">
                    {item.badge}
                  </span>
                )}
                {item.count !== undefined && item.count > 0 && (
                  <span className={cx("text-xs tabular-nums", active ? "text-gold" : "text-charcoal/50")}>{item.count}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
