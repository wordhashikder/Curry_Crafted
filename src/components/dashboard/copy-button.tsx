"use client";

import { useState } from "react";
import { useStore } from "../store";

/** Copies text to the clipboard and confirms with a toast (used for the referral link). */
export function CopyButton({ value, label, copiedMessage, className }: { value: string; label: string; copiedMessage: string; className?: string }) {
  const { toast } = useStore();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // The Clipboard API can be blocked (for example in an embedded preview): show the link instead.
      toast(`Copy this link: ${value}`, "info");
      return;
    }
    setCopied(true);
    toast(copiedMessage);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button type="button" onClick={copy} className={className}>
      {copied ? "Copied" : label}
    </button>
  );
}
