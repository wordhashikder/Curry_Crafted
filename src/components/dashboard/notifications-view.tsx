"use client";

import Link from "next/link";
import { formatPlaced, type DashboardOrder } from "@/lib/dashboard";
import { isUnread, useDashboardDemo } from "@/lib/dashboard-demo";
import { buildNotifications, type PointsEntry } from "@/lib/dashboard-notifications";
import { cx } from "../ui";
import { dashBtn } from "./buttons";

/** Notifications (front-end demonstration built from the account's real activity; read state is kept in this browser). */
export function NotificationsView({ orders, history, contactEmail }: { orders: DashboardOrder[]; history: PointsEntry[]; contactEmail: string }) {
  const { plans, readNotifications, markNotificationsRead } = useDashboardDemo();
  const list = buildNotifications(orders, history, plans);
  const ids = list.map((n) => n.id);
  const unreadCount = list.filter((n, i) => isUnread(n.id, i, readNotifications)).length;

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <h1 className="display text-[2rem] font-normal text-charcoal">Notifications</h1>
        <button type="button" onClick={() => markNotificationsRead(ids, ids)} disabled={unreadCount === 0} className={dashBtn("outline", "sm", "border-forest/25 text-[0.8rem]")}>
          Mark all read
        </button>
      </div>

      {list.length === 0 ? (
        <p className="mt-6 rounded-xl bg-white p-8 text-center text-sm text-charcoal/70">You&apos;re all caught up. Updates about your orders, points and plans will appear here.</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {list.map((n, i) => {
            const unread = isUnread(n.id, i, readNotifications);
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => unread && markNotificationsRead([n.id], ids)}
                  aria-label={`${n.title}${unread ? " (unread)" : ""}`}
                  className={cx(
                    "relative block w-full rounded-xl border px-6 py-5 text-left transition-colors",
                    unread ? "border-[#ece6d8] bg-white hover:border-[#d9b867]" : "cursor-default border-[#ece6d8] bg-[#fcfaf5]",
                  )}
                >
                  {unread && <span aria-hidden="true" className="absolute right-6 top-6 h-2 w-2 rounded-full bg-[#c0392b]" />}
                  <span className="block pr-6 text-[0.95rem] font-semibold text-charcoal">{n.title}</span>
                  <span className="mt-1 block text-[0.88rem] text-charcoal/70">{n.body}</span>
                  <span className="mt-3 block text-[0.75rem] text-charcoal/50">{formatPlaced(n.at)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <section aria-labelledby="need-a-hand" className="mt-6 rounded-xl border border-[#dfe8e1] bg-[#eef3ef] px-6 py-6">
        <h2 id="need-a-hand" className="display text-[1.5rem] font-normal text-charcoal">Need a hand?</h2>
        <p className="mt-2 max-w-3xl text-[0.88rem] leading-relaxed text-charcoal/70">
          Email{" "}
          <a href={`mailto:${contactEmail}`} className="font-medium text-forest underline underline-offset-4">
            {contactEmail}
          </a>{" "}
          or use our{" "}
          <Link href="/contact" className="font-medium text-forest underline underline-offset-4">
            contact form
          </Link>
          . For allergen questions, quote your order reference and we&apos;ll pull the exact batch record.
        </p>
      </section>
    </div>
  );
}
