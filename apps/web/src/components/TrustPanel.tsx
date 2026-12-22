"use client";

import { useState } from "react";
import { ShieldCheck, ChevronDown, ChevronUp } from "lucide-react";
import type { Lang, TrustMetadata } from "@/lib/types";

const CONFIDENCE_STYLES = {
  high: "bg-[#E2EFE9] text-[#1E3F31] border-[#477A65]/30",
  medium: "bg-[#FCE8E0] text-[#6D2812] border-[#C65D36]/30",
  low: "bg-[#FCE8E0] text-[#6D2812] border-[#C65D36]/30",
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

function humanizeSource(src: string, lang: Lang): string {
  if (lang === "en") return src.replace(" (keyless)", "");
  if (src.includes("Open-Meteo")) {
    return lang === "mr"
      ? "Open-Meteo हवामान अंदाज व ३० दिवसांची नोंद"
      : "Open-Meteo मौसम पूर्वानुमान व 30-दिन रिकॉर्ड";
  }
  return src;
}

function humanizeDataPoint(item: string, lang: Lang): string {
  if (item.startsWith("lat=") || item.startsWith("coords=")) {
    return lang === "mr"
      ? "तुमच्या शेताचे ठिकाण (GPS / तालुका केंद्र)"
      : lang === "hi"
      ? "आपके खेत का स्थान (GPS / तहसील केंद्र)"
      : "Farm location coordinates";
  }
  if (item.startsWith("stage_thresholds=")) {
    return lang === "mr"
      ? "सध्याच्या पीक अवस्थेचे हवामान नियम"
      : lang === "hi"
      ? "वर्तमान फसल अवस्था के मौसम नियम"
      : "Crop growth stage weather rules";
  }
  if (item.startsWith("area_acres=")) {
    const acres = item.split("=")[1] ?? "";
    return lang === "mr"
      ? `नोंदवलेले क्षेत्र (${acres} एकर)`
      : lang === "hi"
      ? `दर्ज क्षेत्रफल (${acres} एकड़)`
      : `Registered area (${acres} acres)`;
  }
  if (item.startsWith("stage=")) {
    return lang === "mr"
      ? "लागवडीनुसार पीक अवस्था"
      : lang === "hi"
      ? "बुवाई के अनुसार फसल अवस्था"
      : "Growth stage from sowing";
  }
  if (item.startsWith("sowing_date=") || item.startsWith("days_after_sowing=")) {
    return lang === "mr"
      ? "लागवडीची तारीख व पिकाचे वय"
      : lang === "hi"
      ? "बुवाई की तारीख व फसल के दिन"
      : "Sowing date & crop age";
  }
  if (item.startsWith("crop=")) {
    return lang === "mr"
      ? "तुमचे निवडलेले पीक"
      : lang === "hi"
      ? "आपकी चयनित फसल"
      : "Selected crop";
  }
  if (item.startsWith("month=")) {
    return lang === "mr"
      ? "सध्याच्या महिन्याचा हंगामी दर"
      : lang === "hi"
      ? "वर्तमान महीने का मौसमी भाव"
      : "Current month seasonal trend";
  }
  if (item.startsWith("dealer_count=")) {
    return lang === "mr"
      ? "जवळची कृषी सेवा केंद्रे"
      : lang === "hi"
      ? "नजदीकी कृषि सेवा केंद्र"
      : "Nearby agro input dealers";
  }
  if (item.startsWith("scan_mode=") || item.startsWith("top_confidence=")) {
    return lang === "mr"
      ? "लक्षण व फोटो तपासणी"
      : lang === "hi"
      ? "लक्षण व फोटो जांच"
      : "Symptom & photo analysis";
  }
  if (item.startsWith("intent=")) {
    return lang === "mr"
      ? "तुमच्या प्रश्नाचा विषय"
      : lang === "hi"
      ? "आपके प्रश्न का विषय"
      : "Question topic";
  }
  if (item.startsWith("firecrawl_live=")) {
    return lang === "mr"
      ? "बाजार समितीचे भाव व हंगामी सरासरी"
      : lang === "hi"
      ? "मंडी भाव व मौसमी औसत"
      : "APMC market prices & seasonal history";
  }
  if (item.startsWith("district=") || item.startsWith("crop_id=") || item.startsWith("matched=")) {
    return lang === "mr"
      ? "तुमचा जिल्हा व पिकाशी जुळणाऱ्या योजना"
      : lang === "hi"
      ? "आपके जिले व फसल से जुड़ी योजनाएं"
      : "Matched to your district & crop";
  }
  return item;
}

function humanizeDataList(items: string[], lang: Lang): string {
  const parts = items.flatMap((entry) => entry.split(" · "));
  const unique = Array.from(new Set(parts.map((p) => humanizeDataPoint(p.trim(), lang))));
  return unique.join(" · ");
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
    <div id={id} className="mt-3 overflow-hidden rounded-2xl border border-[#C9C4B0] bg-[#F1EDE1] text-xs text-[#1F2414]">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex min-h-[48px] w-full items-center justify-between px-3.5 py-2.5 font-semibold hover:bg-[#EAD9B5] transition-colors"
      >
        <span className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#477A65] shrink-0" />
          <span>{t.whyThis}</span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${CONFIDENCE_STYLES[trust.confidence]}`}
          >
            {t.confidence[trust.confidence]}
          </span>
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-[#495238]" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[#495238]" />
        )}
      </button>

      {open && (
        <div className="border-t border-[#C9C4B0] bg-white px-3.5 py-3 space-y-2">
          <div>
            <span className="font-semibold text-[#1F2414]">{t.source}</span>{" "}
            <span className="text-[#495238]">{humanizeSource(trust.source, lang)}</span>
          </div>
          <div>
            <span className="font-semibold text-[#1F2414]">{t.dataUsed}</span>{" "}
            <span className="text-[#495238]">{humanizeDataList(trust.data_used, lang)}</span>
          </div>
          <div>
            <span className="font-semibold text-[#1F2414]">{t.freshness}</span>{" "}
            <span className="font-mono text-[11px] font-medium text-[#495238] tabular-nums">
              {new Date(trust.freshness).toLocaleString()}
            </span>
          </div>
          {trust.note && lang === "en" && (
            <div className="rounded-xl border border-[#C65D36]/30 bg-[#FCE8E0] px-3 py-2 font-medium text-[#6D2812]">
              {trust.note}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
