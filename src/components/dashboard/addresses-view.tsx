"use client";

import { useRef, useState, type FormEvent } from "react";
import type { AddressDTO } from "@/lib/types";
import { post } from "../account-ui";
import { useStore } from "../store";
import { cx } from "../ui";
import { dashBtn } from "./buttons";
import { DashField, dashCard, dashInput } from "./form";

type Errors = Record<string, string>;
type Form = { label: string; line1: string; city: string; postcode: string };
const EMPTY: Form = { label: "", line1: "", city: "", postcode: "" };

/** Saved addresses: edit, set default, delete and add, using the existing account address API. */
export function AddressesView({ initial }: { initial: AddressDTO[] }) {
  const { toast } = useStore();
  const [list, setList] = useState(initial);
  const [form, setForm] = useState<Form>(EMPTY);
  const [editing, setEditing] = useState<AddressDTO | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const act = async (action: "delete" | "default", a: AddressDTO) => {
    if (busy) return;
    setBusy(`${action}-${a.id}`);
    const { ok, data } = await post("/api/account/addresses", { action, id: a.id });
    setBusy(null);
    if (!ok) return toast(String(data.error ?? "Something went wrong."), "error");
    setList(data.addresses as AddressDTO[]);
    if (action === "delete" && editing?.id === a.id) cancelEdit();
    toast(action === "delete" ? "Address removed." : `${a.label} is now your default address.`, "info");
  };

  const startEdit = (a: AddressDTO) => {
    setEditing(a);
    setErrors({});
    setForm({ label: a.label, line1: a.line1, city: a.city, postcode: a.postcode });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => formRef.current?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true }), 300);
  };

  const cancelEdit = () => {
    setEditing(null);
    setErrors({});
    setForm(EMPTY);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy("save");
    setErrors({});
    const payload = editing ? { ...form, action: "update", id: editing.id } : { ...form, label: form.label || "Home", action: "create" };
    const { ok, data } = await post("/api/account/addresses", payload);
    setBusy(null);
    if (!ok) {
      setErrors((data.fields as Errors) ?? {});
      if (!data.fields) toast(String(data.error ?? "Something went wrong."), "error");
      return;
    }
    setList(data.addresses as AddressDTO[]);
    toast(editing ? "Address updated." : "Address saved.");
    cancelEdit();
  };

  const input = (id: keyof Form, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input
      id={`addr-${id}`}
      value={form[id]}
      onChange={(e) => setForm({ ...form, [id]: id === "postcode" ? e.target.value.toUpperCase() : e.target.value })}
      aria-invalid={errors[id] ? true : undefined}
      aria-describedby={errors[id] ? `addr-${id}-error` : undefined}
      className={dashInput}
      {...props}
    />
  );

  return (
    <div className="space-y-6">
      <h1 className="sr-only">Addresses</h1>
      {list.length > 0 ? (
        <ul className="grid gap-6 md:grid-cols-2">
          {list.map((a) => (
            <li key={a.id} className={cx(dashCard, "flex flex-col p-6", editing?.id === a.id && "ring-2 ring-[#d9b867]")}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="display text-[1.75rem] font-normal text-charcoal">{a.label}</h2>
                  {a.isDefault && <span className="rounded-md bg-[#e1ede5] px-2 py-0.5 text-[0.62rem] font-bold uppercase leading-4 tracking-[0.06em] text-[#2f6b4a]">Default</span>}
                </div>
                {a.chilled !== undefined && (
                  <span
                    title={a.chilled ? "Chilled and frozen delivery available" : "Chilled delivery doesn't reach this postcode yet; frozen delivers UK-wide"}
                    className={cx(
                      "mt-2 flex-none rounded-md px-2 py-0.5 text-[0.62rem] font-bold uppercase leading-4 tracking-[0.06em]",
                      a.chilled ? "bg-[#e1ede5] text-[#2f6b4a]" : "bg-[#f5ecdb] text-[#ac7c1d]",
                    )}
                  >
                    {a.chilled ? "In area" : "Frozen only"}
                  </span>
                )}
              </div>
              <p className="mt-3 text-[0.9rem] leading-relaxed text-charcoal/65">
                {a.line1}
                {a.line2 && <>, {a.line2}</>}
                <br />
                {a.city}, {a.postcode}
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
                <button type="button" onClick={() => startEdit(a)} className={dashBtn("outline", "sm")} aria-label={`Edit ${a.label} address`}>
                  Edit
                </button>
                {!a.isDefault && (
                  <button type="button" onClick={() => act("default", a)} disabled={Boolean(busy)} className="text-[0.82rem] font-medium text-charcoal hover:text-forest hover:underline">
                    Set default
                  </button>
                )}
                <button type="button" onClick={() => act("delete", a)} disabled={Boolean(busy)} className="text-[0.82rem] font-medium text-charcoal hover:text-danger hover:underline" aria-label={`Delete ${a.label} address`}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className={cx(dashCard, "p-8 text-center text-sm text-charcoal/70")}>You haven&apos;t saved any addresses yet.</p>
      )}

      <form ref={formRef} onSubmit={submit} noValidate className={cx(dashCard, "scroll-mt-28 p-6 sm:p-8")}>
        <h2 className="display text-[1.75rem] font-normal text-charcoal">{editing ? `Edit ${editing.label}` : "Add an address"}</h2>
        <div className="mt-6 grid gap-x-3 gap-y-5 sm:grid-cols-2">
          <DashField label="Label" htmlFor="addr-label" error={errors.label}>
            {input("label", { placeholder: "Home", maxLength: 40 })}
          </DashField>
          <DashField label="Postcode" htmlFor="addr-postcode" error={errors.postcode}>
            {input("postcode", { autoComplete: "postal-code", maxLength: 9, placeholder: "DY8 1AB" })}
          </DashField>
          <DashField label="Street address" htmlFor="addr-line1" error={errors.line1} className="sm:col-span-2">
            {input("line1", { autoComplete: "address-line1" })}
          </DashField>
          <DashField label="Town / city" htmlFor="addr-city" error={errors.city}>
            {input("city", { autoComplete: "address-level2" })}
          </DashField>
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button type="submit" disabled={busy === "save"} className={dashBtn("gold", "lg", "shadow-[0_10px_20px_-12px_rgba(172,124,29,0.8)]")}>
            {busy === "save" && <span className="spinner" />} {editing ? "Save changes" : "Add address"}
          </button>
          {editing && (
            <button type="button" onClick={cancelEdit} className="text-[0.88rem] font-medium text-charcoal hover:text-forest hover:underline">
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
