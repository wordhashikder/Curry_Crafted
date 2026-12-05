"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { UserDTO } from "@/lib/types";
import { useDashboardDemo } from "@/lib/dashboard-demo";
import { SignOutButton, post } from "../account-ui";
import { useStore } from "../store";
import { cx } from "../ui";
import { dashBtn } from "./buttons";
import { DashField, dashCard, dashInput } from "./form";

type Errors = Record<string, string>;

function Toggle({ id, title, body, checked, busy, onChange }: { id: string; title: string; body: string; checked: boolean; busy?: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-[#e6dfcf] px-5 py-5">
      <div>
        <p id={`${id}-label`} className="text-[0.95rem] font-medium text-charcoal">{title}</p>
        <p id={`${id}-desc`} className="mt-1 text-[0.8rem] text-charcoal/60">{body}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-desc`}
        disabled={busy}
        onClick={() => onChange(!checked)}
        className={cx("relative h-6 w-12 flex-none rounded-full transition-colors disabled:opacity-60", checked ? "bg-[#ac7c1d]" : "bg-[#d8d2c4]")}
      >
        <span aria-hidden="true" className={cx("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] duration-200", checked ? "left-[1.625rem]" : "left-0.5")} />
      </button>
    </div>
  );
}

/** Profile: personal details, preferences and password, using the existing account APIs (Order updates is a demo switch). */
export function ProfileView({ user }: { user: UserDTO }) {
  const router = useRouter();
  const { setUser, toast } = useStore();
  const { orderUpdates, setOrderUpdates } = useDashboardDemo();

  const [form, setForm] = useState({ name: user.name, email: user.email, phone: user.phone });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [marketingEmail, setMarketingEmail] = useState(user.marketingEmail);
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNext] = useState("");
  const [pwErrors, setPwErrors] = useState<Errors>({});

  const saveDetails = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy("details");
    setErrors({});
    const { ok, data } = await post("/api/account/details", form);
    setBusy(null);
    if (!ok) {
      setErrors((data.fields as Errors) ?? {});
      return toast(String(data.error ?? "Something went wrong."), "error");
    }
    setUser(data.user as UserDTO);
    toast("Your details have been updated.");
    router.refresh();
  };

  const saveMarketing = async (on: boolean) => {
    setMarketingEmail(on);
    setBusy("marketing");
    // Only the email choice changes here; the SMS choice (on Marketing preferences) is sent back unchanged.
    const { ok, data } = await post("/api/account/preferences", { marketingEmail: on, marketingSms: user.marketingSms });
    setBusy(null);
    if (!ok) {
      setMarketingEmail(!on);
      return toast(String(data.error ?? "Something went wrong."), "error");
    }
    setUser(data.user as UserDTO);
    toast(on ? "You'll receive marketing emails." : "You won't receive marketing emails.");
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy("password");
    setPwErrors({});
    const { ok, data } = await post("/api/account/password", { currentPassword, newPassword });
    setBusy(null);
    if (!ok) {
      setPwErrors((data.fields as Errors) ?? {});
      return toast(String(data.error ?? "Something went wrong."), "error");
    }
    setCurrent("");
    setNext("");
    toast("Your password has been changed.");
  };

  const field = (id: "name" | "email" | "phone", props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input
      id={`p-${id}`}
      value={form[id]}
      onChange={(e) => setForm({ ...form, [id]: e.target.value })}
      aria-invalid={errors[id] ? true : undefined}
      aria-describedby={errors[id] ? `p-${id}-error` : undefined}
      className={dashInput}
      {...props}
    />
  );

  return (
    <div className="space-y-6">
      <h1 className="sr-only">Profile</h1>

      <form onSubmit={saveDetails} noValidate aria-labelledby="personal-details" className={cx(dashCard, "p-6 sm:p-9")}>
        <h2 id="personal-details" className="display text-[1.75rem] font-normal text-charcoal">Personal details</h2>
        <div className="mt-6 grid gap-x-3 gap-y-5 sm:grid-cols-2">
          <DashField label="Full name" htmlFor="p-name" error={errors.name}>{field("name", { autoComplete: "name" })}</DashField>
          <DashField label="Email" htmlFor="p-email" error={errors.email}>{field("email", { type: "email", autoComplete: "email" })}</DashField>
          <DashField label="Phone" htmlFor="p-phone" error={errors.phone}>{field("phone", { type: "tel", autoComplete: "tel" })}</DashField>
        </div>
        <button type="submit" disabled={busy === "details"} className={dashBtn("gold", "lg", "mt-8 shadow-[0_10px_20px_-12px_rgba(172,124,29,0.8)]")}>
          {busy === "details" && <span className="spinner" />} Save changes
        </button>
      </form>

      <section aria-labelledby="preferences" className={cx(dashCard, "p-6 sm:p-9")}>
        <h2 id="preferences" className="display text-[1.75rem] font-normal text-charcoal">Preferences</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 sm:gap-5">
          <Toggle
            id="pref-order-updates"
            title="Order updates"
            body="Production, dispatch and collection alerts"
            checked={orderUpdates}
            onChange={(on) => {
              setOrderUpdates(on);
              toast(on ? "Order update alerts turned on." : "Order update alerts turned off.", "info");
            }}
          />
          <Toggle id="pref-marketing" title="Marketing emails" body="New dishes, seasonal menus, occasional offers" checked={marketingEmail} busy={busy === "marketing"} onChange={saveMarketing} />
        </div>
      </section>

      <form onSubmit={changePassword} noValidate aria-labelledby="security" className={cx(dashCard, "p-6 sm:p-9")}>
        <h2 id="security" className="display text-[1.75rem] font-normal text-charcoal">Security</h2>
        <div className="mt-6 grid gap-x-3 gap-y-5 sm:grid-cols-2">
          <DashField label="Current password" htmlFor="p-current" error={pwErrors.currentPassword}>
            <input id="p-current" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} aria-invalid={pwErrors.currentPassword ? true : undefined} className={dashInput} />
          </DashField>
          <DashField label="New password" htmlFor="p-new" error={pwErrors.newPassword} hint="At least 8 characters.">
            <input id="p-new" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNext(e.target.value)} aria-invalid={pwErrors.newPassword ? true : undefined} className={dashInput} />
          </DashField>
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-6">
          <button type="submit" disabled={busy === "password" || !currentPassword || !newPassword} className={dashBtn("outline", "lg", "border-forest/25")}>
            {busy === "password" && <span className="spinner" />} Change password
          </button>
          <SignOutButton label="Sign out of this device" className="text-[0.92rem] font-medium text-charcoal hover:text-forest hover:underline" />
        </div>
      </form>
    </div>
  );
}
