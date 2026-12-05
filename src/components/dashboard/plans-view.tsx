"use client";

import Image from "next/image";
import { useState } from "react";
import { formatPrice } from "@/lib/types";
import { formatShortDay } from "@/lib/dashboard";
import { useDashboardDemo, type Plan } from "@/lib/dashboard-demo";
import { Modal } from "../client-ui";
import { useStore } from "../store";
import { dashBtn } from "./buttons";

const PLAN_CHIP: Record<Plan["status"], string> = {
  active: "bg-[#e1ede5] text-[#2f6b4a]",
  paused: "bg-[#f5ecdb] text-[#ac7c1d]",
  cancelled: "bg-danger-soft text-danger",
};

/** Subscription management (front-end demonstration: no billing behind it yet). */
export function PlansView() {
  const { plans, pause, skip, resume, cancel } = useDashboardDemo();
  const { toast } = useStore();
  const [confirming, setConfirming] = useState<Plan | null>(null);

  return (
    <div>
      <h1 className="sr-only">Plans</h1>
      <ul className="space-y-6">
        {plans.map((plan) => (
          <li key={plan.id}>
            <article className="flex flex-col gap-5 rounded-xl bg-white p-5 shadow-[0_1px_2px_rgba(15,36,24,0.04),0_10px_30px_-18px_rgba(15,36,24,0.2)] sm:flex-row sm:gap-6 sm:p-7">
              <div className="relative h-40 w-full flex-none overflow-hidden rounded-xl sm:h-32 sm:w-32">
                <Image src={plan.image} alt="" fill sizes="(min-width: 640px) 128px, 100vw" className="object-cover" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="display text-[1.6rem] font-normal text-charcoal sm:text-[1.85rem]">{plan.name}</h2>
                  <span className={`inline-flex rounded-md px-2 py-0.5 text-[0.62rem] font-bold uppercase leading-4 tracking-[0.06em] ${PLAN_CHIP[plan.status]}`}>{plan.status}</span>
                </div>
                <p className="mt-2 text-[0.85rem] text-charcoal/60">
                  {plan.frequencyLabel} · {plan.meals} meals · {formatPrice(plan.pricePence)} per box · running since {formatShortDay(plan.since)}
                </p>
                <p className="mt-3 text-[0.9rem] text-charcoal">
                  {plan.status === "cancelled" ? (
                    <>No more boxes will be sent or charged.</>
                  ) : (
                    <>
                      Next box <strong className="font-semibold text-forest">{formatShortDay(plan.nextBox)}</strong>
                      {plan.status === "paused" && <span className="text-charcoal/65"> (paused — nothing will be charged)</span>}
                    </>
                  )}
                </p>
                {plan.status !== "cancelled" && (
                  <div className="mt-5 flex flex-wrap gap-2.5">
                    {plan.status === "active" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            pause(plan.id);
                            toast(`${plan.name} paused. Nothing will be charged until you resume.`, "info");
                          }}
                          className={dashBtn("outline-dark", "md")}
                        >
                          Pause
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            skip(plan.id);
                            toast(`Next ${plan.name} box skipped.`, "info");
                          }}
                          className={dashBtn("outline-dark", "md")}
                        >
                          Skip next box
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          resume(plan.id);
                          toast(`${plan.name} resumed.`);
                        }}
                        className={dashBtn("gold", "md")}
                      >
                        Resume
                      </button>
                    )}
                    <button type="button" onClick={() => setConfirming(plan)} aria-haspopup="dialog" className={dashBtn("danger", "md")}>
                      Cancel plan
                    </button>
                  </div>
                )}
              </div>
            </article>
          </li>
        ))}
      </ul>

      <p className="mt-6 rounded-xl border border-dashed border-[#cfc6b2] px-5 py-4 text-[0.85rem] leading-relaxed text-charcoal/80 sm:px-6">
        Billing frequency, renewal windows and cancellation terms are set by Curry Crafted. Confirmed and paid boxes are always honoured.
      </p>

      <Modal open={!!confirming} onClose={() => setConfirming(null)} title={`Cancel ${confirming?.name ?? "plan"}?`}>
        <p className="text-sm leading-relaxed text-charcoal/80">No further boxes will be sent or charged. Boxes that are already confirmed and paid will still arrive.</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              if (confirming) {
                cancel(confirming.id);
                toast(`${confirming.name} cancelled.`, "info");
              }
              setConfirming(null);
            }}
            className={dashBtn("danger", "lg", "flex-1")}
          >
            Cancel plan
          </button>
          <button type="button" onClick={() => setConfirming(null)} className={dashBtn("outline-dark", "lg")} data-autofocus>
            Keep plan
          </button>
        </div>
      </Modal>
    </div>
  );
}
