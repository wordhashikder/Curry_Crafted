"use client";

import { useCallback, useSyncExternalStore } from "react";

/*
 * Front-end demonstration state for the customer dashboard: meal plans (subscriptions) and order reviews.
 * There is no billing or backend behind these yet. State is kept in this browser (localStorage) so the
 * overview and Plans page agree and actions survive a reload; it falls back to memory when storage is blocked.
 */

export type PlanStatus = "active" | "paused" | "cancelled";

export type Plan = {
  id: string;
  name: string;
  image: string;
  frequencyLabel: string;
  intervalDays: number;
  meals: number;
  pricePence: number;
  status: PlanStatus;
  /** ISO date-time of the first box. */
  since: string;
  /** ISO date-time of the next box. */
  nextBox: string;
};

export type Review = { rating: number; headline: string; reflections: string; createdAt: string };

type DemoState = {
  version: 1;
  plans: Plan[];
  reviews: Record<string, Review>;
  /** Notification ids the customer has read; null until they first open or mark one (then the newest few start unread). */
  readNotifications?: string[] | null;
  /** "Order updates" alerts switch on the Profile page (demo: there is no backend setting for it yet). */
  orderUpdates?: boolean;
};

const KEY = "cc-dashboard-demo";
const DAY = 86_400_000;

/** The next Friday strictly after `from` (boxes go out on Fridays in the design), at midday UTC. */
function nextFriday(from: Date, weeksAhead = 0): Date {
  const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate(), 12));
  const add = ((5 - d.getUTCDay() + 7) % 7) || 7;
  return new Date(d.getTime() + (add + weeksAhead * 7) * DAY);
}

function initialState(now = new Date()): DemoState {
  const next = nextFriday(now);
  return {
    version: 1,
    plans: [
      {
        id: "seven-day",
        name: "Seven-Day Plan",
        image: "/images/bundle-feast.jpg",
        frequencyLabel: "Weekly",
        intervalDays: 7,
        meals: 7,
        pricePence: 6650,
        status: "active",
        since: new Date(next.getTime() - 4 * 7 * DAY).toISOString(),
        nextBox: next.toISOString(),
      },
      {
        id: "fortnightly",
        name: "Fortnightly Restock",
        image: "/images/hero-bowl.jpg",
        frequencyLabel: "Every 2 weeks",
        intervalDays: 14,
        meals: 6,
        pricePence: 5400,
        status: "paused",
        since: new Date(next.getTime() - 2 * 7 * DAY).toISOString(),
        nextBox: new Date(next.getTime() + 12 * 7 * DAY).toISOString(),
      },
    ],
    reviews: {},
    readNotifications: null,
    orderUpdates: true,
  };
}

let memory: DemoState | null = null;
let serverSnapshot: DemoState | null = null;
const listeners = new Set<() => void>();

function read(): DemoState {
  if (memory) return memory;
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as DemoState) : null;
    memory = parsed && parsed.version === 1 && Array.isArray(parsed.plans) ? parsed : initialState();
  } catch {
    memory = initialState();
  }
  return memory;
}

function write(next: DemoState) {
  memory = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage blocked: keep the in-memory copy */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    memory = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const getServerSnapshot = () => (serverSnapshot ??= initialState());

export function useDashboardDemo() {
  const state = useSyncExternalStore(subscribe, read, getServerSnapshot);

  const updatePlan = useCallback((id: string, change: (p: Plan) => Plan) => {
    const current = read();
    write({ ...current, plans: current.plans.map((p) => (p.id === id ? change(p) : p)) });
  }, []);

  const pause = useCallback((id: string) => updatePlan(id, (p) => ({ ...p, status: "paused" })), [updatePlan]);
  const cancel = useCallback((id: string) => updatePlan(id, (p) => ({ ...p, status: "cancelled" })), [updatePlan]);
  const skip = useCallback((id: string) => updatePlan(id, (p) => ({ ...p, nextBox: new Date(new Date(p.nextBox).getTime() + p.intervalDays * DAY).toISOString() })), [updatePlan]);
  const resume = useCallback(
    (id: string) =>
      updatePlan(id, (p) => {
        // A box date that passed while paused rolls forward to the next Friday.
        const next = new Date(p.nextBox).getTime() > Date.now() ? p.nextBox : nextFriday(new Date()).toISOString();
        return { ...p, status: "active", nextBox: next };
      }),
    [updatePlan],
  );

  const addReview = useCallback((reference: string, review: Omit<Review, "createdAt">) => {
    const current = read();
    write({ ...current, reviews: { ...current.reviews, [reference]: { ...review, createdAt: new Date().toISOString() } } });
  }, []);

  const markNotificationsRead = useCallback((ids: string[], allIds: string[]) => {
    const current = read();
    // The first time, everything except the newest few counts as already read.
    const base = current.readNotifications ?? allIds.slice(INITIAL_UNREAD);
    write({ ...current, readNotifications: Array.from(new Set([...base, ...ids])) });
  }, []);

  const setOrderUpdates = useCallback((on: boolean) => {
    write({ ...read(), orderUpdates: on });
  }, []);

  return {
    plans: state.plans,
    reviews: state.reviews,
    readNotifications: state.readNotifications ?? null,
    orderUpdates: state.orderUpdates ?? true,
    pause,
    skip,
    resume,
    cancel,
    addReview,
    markNotificationsRead,
    setOrderUpdates,
  };
}

/** How many of the newest notifications start unread for a customer who has never opened the list. */
export const INITIAL_UNREAD = 3;

export function isUnread(id: string, index: number, read: string[] | null): boolean {
  return read === null ? index < INITIAL_UNREAD : !read.includes(id);
}

/** The active plan with the soonest next box, if any. */
export function nextActivePlan(plans: Plan[]): Plan | null {
  return plans.filter((p) => p.status === "active").sort((a, b) => a.nextBox.localeCompare(b.nextBox))[0] ?? null;
}
