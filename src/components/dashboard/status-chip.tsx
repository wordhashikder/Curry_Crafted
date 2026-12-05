import { DASHBOARD_STATUS_LABELS, type DashboardStatus } from "@/lib/dashboard";
import { cx } from "../ui";

const TONES: Record<DashboardStatus | "paid" | "web", string> = {
  new: "bg-[#fbf1d5] text-[#ac7c1d]",
  in_production: "bg-[#f6e3c8] text-[#b0651b]",
  packed: "bg-[#e9eef5] text-[#3d5a80]",
  ready: "bg-[#e1ede5] text-[#2f6b4a]",
  completed: "bg-[#e5ede6] text-[#3e7a5c]",
  cancelled: "bg-danger-soft text-danger",
  paid: "bg-[#e1ede5] text-[#3e7a5c]",
  web: "bg-[#ece8de] text-forest",
};

/** Small uppercase status pill used across the dashboard (order status, payment, channel). */
export function StatusChip({ status, label, size = "sm", className }: { status: DashboardStatus | "paid" | "web"; label?: string; size?: "sm" | "md"; className?: string }) {
  const text = label ?? (status === "paid" ? "Paid" : status === "web" ? "Web" : DASHBOARD_STATUS_LABELS[status]);
  return (
    <span
      className={cx(
        "inline-flex items-center whitespace-nowrap rounded-md font-bold uppercase tracking-[0.06em]",
        size === "sm" ? "px-2 py-0.5 text-[0.62rem] leading-4" : "px-3 py-1 text-[0.7rem] leading-5",
        TONES[status],
        className,
      )}
    >
      {text}
    </span>
  );
}
