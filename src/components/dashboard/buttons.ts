import { cx } from "../ui";

/* Button styles for the customer dashboard, sampled from its design (smaller, squarer than the site's marketing buttons). */

type DashBtn = "gold-deep" | "gold" | "outline" | "outline-dark" | "dark" | "danger";

const VARIANTS: Record<DashBtn, string> = {
  "gold-deep": "bg-[#ac7c1d] text-white hover:bg-[#93690f]",
  gold: "bg-[#ecc66c] text-forest hover:bg-[#e3b851]",
  outline: "border border-forest/20 bg-white text-forest hover:border-forest hover:bg-forest hover:text-white",
  "outline-dark": "border border-forest bg-transparent text-forest hover:bg-forest hover:text-white",
  dark: "bg-[#2c4439] text-white hover:bg-[#365446]",
  danger: "bg-[#bd3e2a] text-white hover:bg-[#a33322]",
};

const SIZES = {
  sm: "h-[2.125rem] px-4 text-[0.82rem]",
  md: "h-[2.375rem] px-5 text-[0.88rem]",
  lg: "h-12 px-6 text-[0.95rem]",
};

export function dashBtn(variant: DashBtn, size: keyof typeof SIZES = "md", extra = ""): string {
  return cx(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-colors duration-200 disabled:pointer-events-none disabled:opacity-50",
    VARIANTS[variant],
    SIZES[size],
    extra,
  );
}
