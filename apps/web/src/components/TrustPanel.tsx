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

function stripUrls(text: string): string {
  return text
    .replace(/\s*\([^)]*https?:\/\/[^)]*\)/gi, "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function humanizeTrustSource(src: string, lang: Lang): string {
  const clean = stripUrls(src).replace(" (keyless)", "").trim();
  if (lang === "en") {
    return clean
      .replace(/Firecrawl v2 Live Mandi Scrape/gi, "Live Market Price Search")
      .replace(/Firecrawl Live Check/gi, "Live Market Price Check");
  }

  const parts: string[] = [];
  if (clean.includes("Open-Meteo") || clean.includes("NASA POWER")) {
    parts.push(
      lang === "mr"
        ? "Open-Meteo हवामान अंदाज व ३० दिवसांची नोंद"
        : "Open-Meteo मौसम पूर्वानुमान व 30-दिन रिकॉर्ड"
    );
  }
  if (clean.includes("ICAR") || clean.includes("MPKV") || clean.includes("KVK")) {
    if (clean.includes("ICAR-CICR")) {
      parts.push(lang === "mr" ? "MPKV राहुरी व ICAR-CICR कापूस मार्गदर्शिका" : "MPKV राहुरी व ICAR-CICR कपास मार्गदर्शिका");
    } else if (clean.includes("ICAR-NRCB")) {
      parts.push(lang === "mr" ? "ICAR-NRCB व MPKV राहुरी केळी मार्गदर्शिका" : "ICAR-NRCB व MPKV राहुरी केला मार्गदर्शिका");
    } else if (clean.includes("ICAR-DOGR")) {
      parts.push(lang === "mr" ? "ICAR-DOGR व MPKV राहुरी कांदा मार्गदर्शिका" : "ICAR-DOGR व MPKV राहुरी प्याज मार्गदर्शिका");
    } else {
      parts.push(lang === "mr" ? "ICAR / MPKV / KVK प्रमाणित कृषी माहिती" : "ICAR / MPKV / KVK प्रमाणित कृषि जानकारी");
    }
  }
  if (clean.includes("Gemini Vision")) {
    parts.push(lang === "mr" ? "जेमिनी फोटो तपासणी" : "जेमिनी फोटो जांच");
  }
  if (clean.includes("Deterministic Symptom")) {
    parts.push(lang === "mr" ? "नियम-आधारित लक्षण जुळणी" : "नियम-आधारित लक्षण मिलान");
  }
  if (clean.includes("MahaDBT") || clean.includes("PoCRA") || clean.includes("PM-KISAN") || clean.includes("PMFBY")) {
    parts.push(
      lang === "mr"
        ? "महाडीबीटी / पोकरा / पीएम-किसान / पीक विमा अधिकृत पोर्टल"
        : "महाडीबीटी / पोकरा / पीएम-किसान / फसल बीमा आधिकारिक पोर्टल"
    );
  }
  if (clean.includes("Agro-Dealer") || clean.includes("Agri Input Dealers")) {
    parts.push(lang === "mr" ? "स्थानिक कृषी निविष्ठा विक्रेते दरपत्रक" : "स्थानीय कृषि इनपुट विक्रेता सूची");
  }
  if (clean.includes("Firecrawl")) {
    parts.push(lang === "mr" ? "थेट बाजारभाव शोध" : "लाइव मंडी भाव खोज");
  }
  if (clean.includes("APMC")) {
    parts.push(lang === "mr" ? "APMC बाजार समिती निर्देशिका" : "APMC मंडी निर्देशिका");
  }
  if (clean.includes("Agmarknet") || clean.includes("5-Year Seasonal")) {
    parts.push(lang === "mr" ? "५ वर्षांची हंगामी भाव सरासरी" : "5-वर्षीय मौसमी भाव औसत");
  }
  if (clean.includes("Deterministic Farm Diary")) {
    parts.push(lang === "mr" ? "नियम-आधारित शेत नोंदवही हिशेब" : "नियम-आधारित खेत डायरी गणना");
  }
  if (clean.includes("Offline Browser Calculator")) {
    parts.push(lang === "mr" ? "ऑफलाइन नोंदवही हिशेब (डिव्हाइसवर)" : "ऑफ़लाइन डायरी गणना (डिवाइस पर)");
  }
  if (clean.includes("Voice Action Router") || clean.includes("Deterministic WhatsApp") || clean.includes("Deterministic")) {
    if (parts.length === 0) {
      parts.push(lang === "mr" ? "स्मार्ट शेतकरी नियम-आधारित सहाय्यक" : "स्मार्ट शेतकरी नियम-आधारित सहायक");
    }
  }

  return parts.length > 0 ? Array.from(new Set(parts)).join(" + ") : clean;
}

function humanizeDataPoint(item: string, lang: Lang): string {
  const cleaned = stripUrls(item);
  if (cleaned.startsWith("lat=") || cleaned.startsWith("coords=") || cleaned.startsWith("farm_coords=")) {
    return lang === "mr"
      ? "तुमच्या शेताचे ठिकाण (GPS / तालुका केंद्र)"
      : lang === "hi"
      ? "आपके खेत का स्थान (GPS / तहसील केंद्र)"
      : "Farm location coordinates";
  }
  if (cleaned === "apmc_coordinates") {
    return lang === "mr"
      ? "जवळच्या बाजार समित्यांची ठिकाणे"
      : lang === "hi"
      ? "नज़दीकी मंडियों के स्थान"
      : "Nearby APMC market locations";
  }
  if (cleaned === "crop_config" || cleaned === "default_initial_stage") {
    return lang === "mr"
      ? "प्रमाणित पीक अवस्था वेळापत्रक"
      : lang === "hi"
      ? "प्रमाणित फसल अवस्था कैलेंडर"
      : "Verified crop stage schedule";
  }
  if (cleaned.startsWith("stage_thresholds=")) {
    return lang === "mr"
      ? "सध्याच्या पीक अवस्थेचे हवामान नियम"
      : lang === "hi"
      ? "वर्तमान फसल अवस्था के मौसम नियम"
      : "Crop growth stage weather rules";
  }
  if (cleaned.startsWith("area_acres=") || cleaned.startsWith("Area:")) {
    const acres = cleaned.includes("=") ? cleaned.split("=")[1] : cleaned.replace(/[^0-9.]/g, "");
    return lang === "mr"
      ? `नोंदवलेले क्षेत्र (${acres} एकर)`
      : lang === "hi"
      ? `दर्ज क्षेत्रफल (${acres} एकड़)`
      : `Registered area (${acres} acres)`;
  }
  if (cleaned.startsWith("entries=")) {
    const count = cleaned.split("=")[1] ?? "0";
    return lang === "mr"
      ? `नोंदवहीतील ${count} नोंदी`
      : lang === "hi"
      ? `डायरी की ${count} प्रविष्टियां`
      : `${count} diary entries`;
  }
  if (cleaned.startsWith("LocalStorage offline")) {
    return lang === "mr"
      ? "फोनवर जतन केलेल्या नोंदवही नोंदी"
      : lang === "hi"
      ? "डिवाइस पर सहेजी गई डायरी प्रविष्टियां"
      : "Offline saved diary entries";
  }
  if (cleaned.startsWith("has_image=")) {
    return lang === "mr"
      ? "अपलोड केलेला पिकाचा फोटो"
      : lang === "hi"
      ? "अपलोड की गई फसल की फोटो"
      : "Uploaded crop photo";
  }
  if (cleaned.startsWith("image_status=")) {
    const st = cleaned.split("=")[1] ?? "";
    if (st === "not_a_crop_image") {
      return lang === "mr"
        ? "फोटो पिकाचा नसल्याचे आढळले"
        : lang === "hi"
        ? "फोटो फसल की नहीं पाई गई"
        : "Non-crop photo detected";
    }
    if (st === "healthy_crop") {
      return lang === "mr"
        ? "पीक निरोगी आढळले"
        : lang === "hi"
        ? "फसल स्वस्थ पाई गई"
        : "Healthy crop detected";
    }
    return lang === "mr" ? "फोटो तपासणी स्थिती" : lang === "hi" ? "फोटो जांच स्थिति" : "Photo check status";
  }
  if (cleaned.startsWith("tab=")) {
    return lang === "mr"
      ? "निवडलेला विभाग"
      : lang === "hi"
      ? "चयनित अनुभाग"
      : "Selected section";
  }
  if (cleaned.startsWith("stage=")) {
    return lang === "mr"
      ? "लागवडीनुसार पीक अवस्था"
      : lang === "hi"
      ? "बुवाई के अनुसार फसल अवस्था"
      : "Growth stage from sowing";
  }
  if (cleaned.startsWith("sowing_date=") || cleaned.startsWith("days_after_sowing=")) {
    return lang === "mr"
      ? "लागवडीची तारीख व पिकाचे वय"
      : lang === "hi"
      ? "बुवाई की तारीख व फसल के दिन"
      : "Sowing date & crop age";
  }
  if (cleaned.startsWith("crop=")) {
    return lang === "mr"
      ? "तुमचे निवडलेले पीक"
      : lang === "hi"
      ? "आपकी चयनित फसल"
      : "Selected crop";
  }
  if (cleaned.startsWith("month=")) {
    return lang === "mr"
      ? "सध्याच्या महिन्याचा हंगामी दर"
      : lang === "hi"
      ? "वर्तमान महीने का मौसमी भाव"
      : "Current month seasonal trend";
  }
  if (cleaned.startsWith("dealer_count=")) {
    return lang === "mr"
      ? "जवळची कृषी सेवा केंद्रे"
      : lang === "hi"
      ? "नजदीकी कृषि सेवा केंद्र"
      : "Nearby agro input dealers";
  }
  if (cleaned.startsWith("scan_mode=") || cleaned.startsWith("top_confidence=")) {
    return lang === "mr"
      ? "लक्षण व फोटो तपासणी"
      : lang === "hi"
      ? "लक्षण व फोटो जांच"
      : "Symptom & photo analysis";
  }
  if (cleaned.startsWith("intent=")) {
    return lang === "mr"
      ? "तुमच्या प्रश्नाचा विषय"
      : lang === "hi"
      ? "आपके प्रश्न का विषय"
      : "Question topic";
  }
  if (cleaned.startsWith("firecrawl_live=")) {
    return lang === "mr"
      ? "बाजार समितीचे भाव व हंगामी सरासरी"
      : lang === "hi"
      ? "मंडी भाव व मौसमी औसत"
      : "APMC market prices & seasonal history";
  }
  if (cleaned.startsWith("district=") || cleaned.startsWith("crop_id=") || cleaned.startsWith("matched=")) {
    return lang === "mr"
      ? "तुमचा जिल्हा व पिकाशी जुळणाऱ्या योजना"
      : lang === "hi"
      ? "आपके जिले व फसल से जुड़ी योजनाएं"
      : "Matched to your district & crop";
  }
  return cleaned;
}

function humanizeDataList(items: string[], lang: Lang): string {
  const parts = items.flatMap((entry) => entry.split(" · "));
  const unique = Array.from(new Set(parts.map((p) => humanizeDataPoint(p.trim(), lang)).filter(Boolean)));
  return unique.join(" · ");
}

function localizeTrustNote(note: string | null | undefined, lang: Lang): string | null {
  if (!note) return null;
  const clean = stripUrls(note);
  if (!clean) return null;
  if (lang === "en") return clean;

  if (clean.includes("Sowing date not entered")) {
    return lang === "mr"
      ? "लागवड तारीख भरलेली नसल्याने सुरुवातीची अवस्था दाखवत आहे. अचूक सल्ल्यासाठी लागवड तारीख जोडा."
      : "बुवाई की तारीख दर्ज नहीं होने से प्रारंभिक अवस्था दिखाई जा रही है। सटीक सलाह के लिए बुवाई तारीख जोड़ें।";
  }
  if (clean.includes("Deterministic stage-based NPK")) {
    return lang === "mr"
      ? "राज्य कृषी विद्यापीठाच्या अवस्थेनुसार प्रति एकर NPK शिफारस."
      : "राज्य कृषि विश्वविद्यालय के अनुसार फसल अवस्था आधारित प्रति एकड़ NPK अनुशंसा।";
  }
  if (clean.includes("Treatment steps come strictly from verified ICAR/MPKV")) {
    return lang === "mr"
      ? "उपचार केवळ प्रमाणित ICAR/MPKV मार्गदर्शक तक्त्यांवर आधारित आहेत; AI रासायनिक प्रमाण सुचवत नाही."
      : "उपचार केवल प्रमाणित ICAR/MPKV तालिकाओं से हैं; AI रासायनिक मात्रा तय नहीं करता।";
  }
  if (clean.includes("Net price = Modal price")) {
    return lang === "mr"
      ? "निव्वळ भाव = सर्वसाधारण भाव वजा ₹२.५/किमी/क्विंटल वाहतूक खर्च (किमान ₹४०/क्विंटल)."
      : "शुद्ध भाव = मॉडल भाव घटा ₹2.5/किमी/क्विंटल परिवहन खर्च (न्यूनतम ₹40/क्विंटल)।";
  }
  if (clean.includes("Ranked by nearest dealer distance")) {
    return lang === "mr"
      ? "जवळच्या विक्रेत्याच्या अंतरानुसार व क्षेत्रफळानुसार एकूण खर्चाची क्रमवारी."
      : "नज़दीकी विक्रेता दूरी व क्षेत्रफल अनुसार कुल लागत के क्रम में।";
  }
  if (clean.includes("All totals, cost/acre")) {
    return lang === "mr"
      ? "एकूण खर्च, प्रति एकर खर्च व नफा तुमच्या नोंदवहीतील नोंदींवरून मोजलेला आहे."
      : "कुल लागत, प्रति एकड़ खर्च और लाभ आपकी डायरी प्रविष्टियों से गणना किए गए हैं।";
  }
  if (clean.includes("Computed locally while offline")) {
    return lang === "mr"
      ? "ऑफलाइन असताना फोनवर मोजलेले; इंटरनेट जोडल्यावर API सोबत जुळते."
      : "ऑफ़लाइन रहते समय डिवाइस पर गणना की गई; ऑनलाइन होने पर API से जुड़ता है।";
  }
  if (clean.includes("Verify exact village eligibility")) {
    return lang === "mr"
      ? "अर्ज करण्यापूर्वी महाडीबीटी / पीएमएफबीवाय पोर्टलवर गावाची पात्रता व कागदपत्रे तपासा."
      : "आवेदन से पहले महाडीबीटी / पीएमएफबीवाई पोर्टल पर पात्रता व दस्तावेज़ जांचें।";
  }
  // Omit untranslated English notes when UI is in Marathi or Hindi
  return null;
}

export function TrustPanel({ trust, lang = "en", id, open: controlledOpen, onOpenChange }: TrustPanelProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };
  const t = LABELS[lang];
  const localizedNote = localizeTrustNote(trust.note, lang);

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
            <span className="text-[#495238]">{humanizeTrustSource(trust.source, lang)}</span>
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
          {localizedNote && (
            <div className="rounded-xl border border-[#C65D36]/30 bg-[#FCE8E0] px-3 py-2 font-medium text-[#6D2812]">
              {localizedNote}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
