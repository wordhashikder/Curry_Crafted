export type Testimonial = {
  id: string;
  /** 1 to 5 */
  rating: number;
  name: string;
  /** Headline pulled from the review, shown as the quote. */
  title: string;
  /** The review itself. */
  body: string;
  /** Shows the "Verified Order" badge: only set when the review is tied to a real order. */
  verified: boolean;
  /** e.g. "Reviewed 3 days ago" */
  reviewed: string;
  /** Avatar colour behind the reviewer's initials. */
  tone: "forest" | "bronze" | "emerald";
};

/**
 * Customer reviews shown in the home page "Words From the Table." section, as supplied in the approved landing page design.
 * The home page hides the whole section while this list is empty. Only publish real, approved reviews (with the customer's
 * consent): replace or confirm these entries, or load them from your review provider, before launch.
 */
export const testimonials: Testimonial[] = [
  {
    id: "amina-k",
    rating: 5,
    name: "Amina K.",
    title: "The spice depth is unlike any chilled curry we’ve ever bought. True 8-hour hand craftsmanship.",
    body: "We received our Saturday dispatch in dry ice and left it to gently temper before heating on the stovetop on low heat for 14 minutes. The gravy didn’t split—the cultured butter emulsified with the smoked Kashmiri chilies beautifully. The char on the chicken thighs tasted like authentic tandoor clay ovens, not liquid smoke.",
    verified: true,
    reviewed: "Reviewed 3 days ago",
    tone: "forest",
  },
  {
    id: "david-m",
    rating: 5,
    name: "David M.",
    title: "Legitimate fine-dining restaurant standard at home on a Tuesday evening.",
    body: "I am usually skeptical of premade gourmet curries claiming artisan heritage, but this completely reset my expectations. The chicken retains incredible moisture—tender to the fork without disintegrating. The acidity from the sun-ripened tomatoes cuts through the butter cleanly, so you don’t feel weighed down.",
    verified: true,
    reviewed: "Reviewed 3 days ago",
    tone: "bronze",
  },
  {
    id: "priya-ravi-s",
    rating: 5,
    name: "Priya & Ravi S.",
    title: "Tastes like it simmered for 8 hours on a slow flame — sensational naan pairing.",
    body: "Growing up with grandmothers who hand-ground whole cumin and green cardamom on stone silbattas, we are tough judges. Curry Crafted captured that layered release of spices where the clove and mace announce themselves only at the back of the throat. Truly exceptional culinary discipline.",
    verified: true,
    reviewed: "Reviewed 3 days ago",
    tone: "emerald",
  },
];
