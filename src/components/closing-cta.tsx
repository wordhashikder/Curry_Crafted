import Link from "next/link";
import { btn } from "./ui";

/**
 * Closing "Taste what taking your time tastes like." band used at the foot of the Our Story and Contact pages.
 * Buttons as in the design: "Shop the menu" and "Build a bundle".
 */
export function ClosingCta() {
  return (
    <section className="on-dark bg-forest py-20 text-center text-cream md:py-28" aria-labelledby="closing-cta">
      <div className="container-x">
        <h2 id="closing-cta" className="display mx-auto max-w-3xl text-[clamp(2.4rem,6vw,4.5rem)]">
          Taste what taking your time <em className="text-gold-metal pr-[0.1em]">tastes like.</em>
        </h2>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link href="/shop" className={btn("gold", "lg")}>Shop the menu</Link>
          <Link href="/bundles" className={btn("outline-light", "lg")}>Build a bundle</Link>
        </div>
      </div>
    </section>
  );
}
