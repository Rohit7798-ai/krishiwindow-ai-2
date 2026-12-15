"use client";

import { useState } from "react";
import { ShieldCheck, ChevronDown, ChevronUp } from "lucide-react";
import type { Lang, TrustMetadata } from "@/lib/types";

const CONFIDENCE_STYLES = {
  high: "bg-[#DCFCE7] text-[#14532D] border-[#15803D]/30",
  medium: "bg-[#FEF3C7] text-[#78350F] border-[#B45309]/30",
  low: "bg-[#FFDAD6] text-[#93000A] border-[#BA1A1A]/30",
};

const LABELS: Record<
  Lang,
  {
    whyThis: string;
    source: string;
    dataUsed: string;
    freshness: string;
    confidence: Record<TrustMetadata["confidence"], string>;
  }
> = {
  en: {
    whyThis: "Why this?",
    source: "Source:",
    dataUsed: "Data used:",
    freshness: "Freshness:",
    confidence: { high: "high", medium: "medium", low: "low" },
  },
  mr: {
    whyThis: "हे का?",
    source: "स्रोत:",
    dataUsed: "वापरलेली माहिती:",
    freshness: "ताजेपणा:",
    confidence: { high: "उच्च", medium: "मध्यम", low: "कमी" },
  },
  hi: {
    whyThis: "यह क्यों?",
    source: "स्रोत:",
    dataUsed: "उपयोग किया गया डेटा:",
    freshness: "ताज़गी:",
    confidence: { high: "उच्च", medium: "मध्यम", low: "कम" },
  },
};

interface TrustPanelProps {
  trust: TrustMetadata;
  lang?: Lang;
  id?: string;
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
}

export function TrustPanel({ trust, lang = "en", id, open: controlledOpen, onOpenChange }: TrustPanelProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };
  const t = LABELS[lang];

  return (
    <div id={id} className="mt-3 overflow-hidden rounded-2xl border border-[#CFC3CE] bg-[#FAF1F7] text-xs text-[#1E1A1E]">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex min-h-[48px] w-full items-center justify-between px-3.5 py-2.5 font-semibold hover:bg-[#F4ECF1] transition-colors"
      >
        <span className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#15803D] shrink-0" />
          <span>{t.whyThis}</span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${CONFIDENCE_STYLES[trust.confidence]}`}
          >
            {t.confidence[trust.confidence]}
          </span>
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-[#4C444D]" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[#4C444D]" />
        )}
      </button>

      {open && (
        <div className="border-t border-[#CFC3CE] bg-white px-3.5 py-3 space-y-2">
          <div>
            <span className="font-semibold text-[#1E1A1E]">{t.source}</span>{" "}
            <span className="text-[#4C444D]">{trust.source}</span>
          </div>
          <div>
            <span className="font-semibold text-[#1E1A1E]">{t.dataUsed}</span>{" "}
            <span className="text-[#4C444D]">{trust.data_used.join(" · ")}</span>
          </div>
          <div>
            <span className="font-semibold text-[#1E1A1E]">{t.freshness}</span>{" "}
            <span className="font-mono text-[11px] font-medium text-[#4C444D] tabular-nums">
              {new Date(trust.freshness).toLocaleString()}
            </span>
          </div>
          {trust.note && (
            <div className="rounded-xl border border-[#B45309]/30 bg-[#FEF3C7] px-3 py-2 font-medium text-[#78350F]">
              {trust.note}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
