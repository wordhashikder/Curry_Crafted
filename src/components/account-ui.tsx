"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { formatPrice, type CartLine, type PostcodeResult, type UserDTO } from "@/lib/types";
import { Modal } from "./client-ui";
import { useStore } from "./store";
import { Icon, Notice, RangeBadge, btn, cx } from "./ui";

export async function post(url: string, body: unknown): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return { ok: res.ok, status: res.status, data: await res.json() };
  } catch {
    return { ok: false, status: 0, data: { error: "We couldn't reach the server. Check your connection and try again." } };
  }
}

/** Signs the customer out (used in the dashboard header). */
export function SignOutButton({ className, label = "Sign out" }: { className?: string; label?: string }) {
  const router = useRouter();
  const { setUser, toast } = useStore();
  const [busy, setBusy] = useState(false);

  const logout = async () => {
    if (busy) return;
    setBusy(true);
    const { ok } = await post("/api/auth/logout", {});
    setBusy(false);
    if (!ok) return toast("We couldn't sign you out. Please try again.", "error");
    setUser(null);
    toast("You've been signed out.", "info");
    router.push("/");
    router.refresh();
  };

  return (
    <button type="button" onClick={logout} disabled={busy} className={className}>
      {busy ? "Signing out…" : label}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Reorder                                                             */
/* ------------------------------------------------------------------ */

type ReorderItem = {
  name: string;
  range: "chilled" | "frozen";
  qty: number;
  wasPence: number;
  nowPence: number | null;
  status: "available" | "unavailable" | "chilled-unchecked" | "not-deliverable";
  reason: string | null;
  line: CartLine | null;
};

export function ReorderButton({
  reference,
  variant = "primary",
  size = "sm",
  label = "Reorder",
  className,
  showIcon = true,
  trailing,
}: {
  reference: string;
  variant?: "primary" | "outline" | "gold";
  size?: "sm" | "md" | "lg";
  label?: string;
  /** Replaces the standard button styling (used by the dashboard's own button styles). */
  className?: string;
  showIcon?: boolean;
  /** Extra content after the label, such as an arrow. */
  trailing?: ReactNode;
}) {
  const { addLines, setDrawerOpen, requestPostcode, toast } = useStore();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<{ status: "loading" } | { status: "error"; message: string } | { status: "ready"; items: ReorderItem[]; postcode: PostcodeResult | null }>({ status: "loading" });

  const check = async () => {
    setOpen(true);
    setState({ status: "loading" });
    const { ok, data } = await post(`/api/orders/${reference}/reorder`, {});
    if (!ok) return setState({ status: "error", message: String(data.error ?? "We couldn't check this order.") });
    setState({ status: "ready", items: data.items as ReorderItem[], postcode: (data.postcode as PostcodeResult | null) ?? null });
  };

  const ready = state.status === "ready" ? state : null;
  const available = ready?.items.filter((i) => i.line) ?? [];
  const needsPostcode = ready?.items.some((i) => i.status === "chilled-unchecked") ?? false;
  const priceChanged = available.some((i) => i.nowPence !== null && i.nowPence !== i.wasPence);

  const add = () => {
    addLines(available.map((i) => i.line as CartLine));
    setOpen(false);
    setDrawerOpen(true);
    toast(`${available.length} item${available.length === 1 ? "" : "s"} from order ${reference} added to your basket.`);
  };

  return (
    <>
      <button type="button" onClick={check} className={className ?? btn(variant, size)}>
        {showIcon && <Icon name="refresh" className="h-4 w-4" />} {label}
        {trailing}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Reorder ${reference}`} wide>
        {state.status === "loading" && (
          <div aria-busy="true" className="space-y-3">
            <p className="text-sm text-charcoal/75">Checking today&apos;s availability, prices and delivery for your postcode…</p>
            <div className="skeleton h-14" />
            <div className="skeleton h-14" />
          </div>
        )}
        {state.status === "error" && <Notice tone="error">{state.message}</Notice>}
        {ready && (
          <div>
            <p className="text-sm leading-relaxed text-charcoal/80">
              We&apos;ve checked each item against today&apos;s menu, current prices and delivery to {ready.postcode ? <strong className="text-forest">{ready.postcode.postcode}</strong> : "your area"}.
            </p>
            <ul className="mt-4 divide-y divide-forest/10 rounded-2xl bg-white px-4">
              {ready.items.map((item, i) => {
                const okItem = item.status === "available";
                const changed = okItem && item.nowPence !== null && item.nowPence !== item.wasPence;
                return (
                  <li key={i} className="flex items-start gap-3 py-3.5">
                    <span className={cx("mt-0.5 grid h-6 w-6 flex-none place-items-center rounded-full", okItem ? "bg-forest text-gold" : "bg-danger-soft text-danger")}>
                      <Icon name={okItem ? "check" : "close"} className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1 text-sm">
                      <p className={cx("font-semibold", okItem ? "text-forest" : "text-charcoal/60 line-through")}>
                        {item.qty} × {item.name}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                        <RangeBadge range={item.range} size="sm" />
                        {!okItem && <span className="font-semibold text-danger">{item.reason}</span>}
                        {changed && (
                          <span className="font-semibold text-forest">
                            Price updated: was {formatPrice(item.wasPence)}, now {formatPrice(item.nowPence as number)}
                          </span>
                        )}
                      </p>
                    </div>
                    {okItem && item.nowPence !== null && <span className="text-sm font-semibold tabular-nums text-forest">{formatPrice(item.nowPence)}</span>}
                  </li>
                );
              })}
            </ul>
            {priceChanged && <p className="mt-3 text-xs font-medium text-charcoal/75">Some prices have changed since this order. Today&apos;s prices will apply.</p>}
            {needsPostcode && (
              <Notice className="mt-4" title="Chilled items need a postcode check">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    requestPostcode(undefined, "Check your postcode, then choose Reorder again to add your chilled dishes.");
                  }}
                  className="font-semibold text-forest underline underline-offset-4"
                >
                  Check your postcode
                </button>{" "}
                to confirm chilled delivery, then reorder again.
              </Notice>
            )}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={add} disabled={available.length === 0} className={btn("primary", "md", "flex-1")}>
                {available.length === 0 ? "Nothing available to add" : `Add ${available.length} available item${available.length === 1 ? "" : "s"} to basket`}
              </button>
              <button type="button" onClick={() => setOpen(false)} className={btn("outline", "md")}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Marketing preferences                                               */
/* ------------------------------------------------------------------ */

export function PreferencesForm({ user }: { user: UserDTO }) {
  const { setUser, toast } = useStore();
  const [prefs, setPrefs] = useState({ marketingEmail: user.marketingEmail, marketingSms: user.marketingSms });
  const [busy, setBusy] = useState(false);
  const dirty = prefs.marketingEmail !== user.marketingEmail || prefs.marketingSms !== user.marketingSms;
  const [saved, setSaved] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const { ok, data } = await post("/api/account/preferences", prefs);
    setBusy(false);
    if (!ok) return toast(String(data.error ?? "Something went wrong."), "error");
    setUser(data.user as UserDTO);
    setSaved(true);
    toast("Your marketing preferences have been saved.");
  };

  const row = (key: "marketingEmail" | "marketingSms", title: string, body: string) => (
    <label className="flex cursor-pointer items-start justify-between gap-5 rounded-2xl border border-forest/10 p-5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold">
      <span>
        <span className="font-semibold text-forest">{title}</span>
        <span className="mt-1 block text-sm leading-relaxed text-charcoal/75">{body}</span>
      </span>
      <span className="relative mt-1 flex-none">
        <input
          type="checkbox"
          role="switch"
          checked={prefs[key]}
          onChange={(e) => {
            setPrefs({ ...prefs, [key]: e.target.checked });
            setSaved(false);
          }}
          className="peer sr-only"
        />
        <span className="block h-7 w-12 rounded-full bg-forest/20 transition-colors peer-checked:bg-forest" />
        <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5 peer-checked:bg-gold" />
      </span>
    </label>
  );

  return (
    <form onSubmit={submit} className="space-y-4 rounded-3xl bg-white p-6 shadow-[var(--shadow-card)] md:p-8">
      {row("marketingEmail", "Email", "New dishes, seasonal specials and member offers by email.")}
      {row("marketingSms", "Text message", "Occasional offers and reminders by SMS to the number on your account.")}
      <p className="text-xs leading-relaxed text-charcoal/65">
        We only send marketing if you opt in here. Order and delivery messages are always sent because they&apos;re needed to fulfil your order. See our{" "}
        <Link href="/legal/privacy" className="underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </p>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={busy || (!dirty && !saved) || saved} className={btn("primary", "md")}>
          {busy && <span className="spinner" />} {saved ? "Saved" : "Save preferences"}
        </button>
      </div>
    </form>
  );
}
