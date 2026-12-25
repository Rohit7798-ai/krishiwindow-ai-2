"use client";

import { useEffect, useRef, useState } from "react";
import {
  Clock,
  FlaskConical,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import { localizeInputCategory, localizeInputProduct, localizeInputUnit, localizeTalukaName } from "@/lib/i18n";
import type { FarmContextResponse, InputCategory, InputPricesResponse, Lang } from "@/lib/types";
import { fetchWithRetry, readOfflineCache, writeOfflineCache } from "@/lib/network";
import { TrustPanel } from "./TrustPanel";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const CATEGORY_LABELS: { id: InputCategory | "all"; labels: Record<Lang, string> }[] = [
  { id: "all", labels: { en: "All Inputs", mr: "सर्व निविष्ठा", hi: "सभी इनपुट" } },
  { id: "complex_npk", labels: { en: "Complex NPK", mr: "संयुक्त NPK", hi: "कॉम्प्लेक्स NPK" } },
  { id: "water_soluble", labels: { en: "Water-Soluble", mr: "पाण्यात विरघळणारे", hi: "पानी में घुलनशील" } },
  { id: "micronutrient", labels: { en: "Micronutrients", mr: "सूक्ष्म अन्नद्रव्ये", hi: "सूक्ष्म पोषक तत्व" } },
  { id: "bio_fertilizer", labels: { en: "Bio-Fertilizers", mr: "जैविक खते", hi: "जैव उर्वरक" } },
  { id: "pesticide", labels: { en: "Pesticides", mr: "कीटकनाशके", hi: "कीटनाशक" } },
];

const LABELS: Record<Lang, Record<string, string>> = {
  en: {
    title: "Nearby Input Prices",
    acres: "acres",
    dasPrefix: "DAS",
    stageGuide: "Stage guide · Not soil-specific",
    soilSpecific: "Soil-specific dose",
    recommendedInput: "Area-scaled NPK requirement",
    kgUnit: "kg",
    totalLabel: "total",
    waitRain: "Check spray/rain window",
    stageDose: "Stage dose",
    nitrogen: "Nitrogen (N)",
    phosphorus: "Phosphorus (P)",
    potassium: "Potassium (K)",
    perAcre: "kg/ac",
    listen: "Listen",
    stopAudio: "Stop",
    whyThis: "Why this?",
    dealersLabel: "listings",
    bestTotal: "Nearest / Best",
    subtitlePrefix: "Ranked by distance and total cost for",
    liveCatalog: "Live Dealer Catalog",
    refCatalog: "Verified Reference Catalog",
    loading: "Loading dealer prices...",
    empty: "No input price listings found for this category.",
    mrpNote: "Govt. MRP fixed: Urea ₹266.50 / 45 kg · DAP ₹1,350 / 50 kg at all authorized dealers.",
  },
  mr: {
    title: "जवळचे निविष्ठा दर",
    acres: "एकर",
    dasPrefix: "दिवस",
    stageGuide: "अवस्था मार्गदर्शक · माती परीक्षणानुसार नाही",
    soilSpecific: "माती परीक्षणानुसार मात्रा",
    recommendedInput: "क्षेत्रफळानुसार NPK गरज",
    kgUnit: "किलो",
    totalLabel: "एकूण",
    waitRain: "पाऊस / फवारणी वेळ तपासा",
    stageDose: "अवस्था मात्रा",
    nitrogen: "नत्र (N)",
    phosphorus: "स्फुरद (P)",
    potassium: "पालाश (K)",
    perAcre: "किग्रॅ/एकर",
    listen: "ऐका",
    stopAudio: "थांबवा",
    whyThis: "हे का?",
    dealersLabel: "दर",
    bestTotal: "सर्वात जवळ / योग्य",
    subtitlePrefix: "अंतर व एकूण खर्चानुसार क्रमवारी:",
    liveCatalog: "थेट विक्रेता दरपत्रक",
    refCatalog: "प्रमाणित संदर्भ दरपत्रक",
    loading: "विक्रेत्यांचे दर लोड होत आहेत...",
    empty: "या वर्गासाठी निविष्ठा दर उपलब्ध नाहीत.",
    mrpNote: "शासकीय MRP निश्चित: युरिया ₹266.50 / 45 किग्रॅ · DAP ₹1,350 / 50 किग्रॅ सर्व अधिकृत विक्रेत्यांकडे.",
  },
  hi: {
    title: "नज़दीकी इनपुट भाव",
    acres: "एकड़",
    dasPrefix: "दिन",
    stageGuide: "अवस्था गाइड · मिट्टी जांच आधारित नहीं",
    soilSpecific: "मिट्टी जांच आधारित खुराक",
    recommendedInput: "क्षेत्रफल अनुसार NPK आवश्यकता",
    kgUnit: "किग्रा",
    totalLabel: "कुल",
    waitRain: "बारिश / छिड़काव समय जांचें",
    stageDose: "अवस्था खुराक",
    nitrogen: "नाइट्रोजन (N)",
    phosphorus: "फॉस्फोरस (P)",
    potassium: "पोटाश (K)",
    perAcre: "किग्रा/एकड़",
    listen: "सुनें",
    stopAudio: "रोकें",
    whyThis: "यह क्यों?",
    dealersLabel: "विकल्प",
    bestTotal: "सबसे नज़दीक / श्रेष्ठ",
    subtitlePrefix: "दूरी और कुल लागत के अनुसार क्रम:",
    liveCatalog: "लाइव विक्रेता सूची",
    refCatalog: "प्रमाणित संदर्भ सूची",
    loading: "विक्रेता भाव लोड हो रहे हैं...",
    empty: "इस श्रेणी के लिए कोई इनपुट भाव नहीं मिला।",
    mrpNote: "सरकारी MRP तय: यूरिया ₹266.50 / 45 किग्रा · DAP ₹1,350 / 50 किग्रा सभी अधिकृत विक्रेताओं पर।",
  },
};

const TTS_LOCALE: Record<Lang, string> = {
  mr: "mr-IN",
  hi: "hi-IN",
  en: "en-IN",
};

interface Props {
  lang: Lang;
  farm: FarmContextResponse;
}

export function InputPricesPanel({ lang, farm }: Props) {
  const t = LABELS[lang];
  const [category, setCategory] = useState<InputCategory | "all">("all");
  const [data, setData] = useState<InputPricesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [trustOpen, setTrustOpen] = useState(false);
  const trustRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const cacheKey = `kw2_inputs_${farm.location.district}_${farm.area.acres.toFixed(4)}_${category}`;
    const fetchPrices = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          district: farm.location.district,
          area_acres: farm.area.acres.toString(),
          lat: farm.location.latitude.toString(),
          lon: farm.location.longitude.toString(),
        });
        if (category !== "all") params.set("category", category);

        const res = await fetchWithRetry(`${API_BASE}/api/v1/inputs/prices?${params.toString()}`, {
          signal: controller.signal,
        });
        const json: InputPricesResponse = await res.json();
        setData(json);
        writeOfflineCache(cacheKey, json);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          const cached = readOfflineCache<InputPricesResponse>(cacheKey);
          if (cached) {
            setData(cached);
          } else {
            const fallbackErr =
              lang === "mr"
                ? "निविष्ठा दर लोड होऊ शकले नाहीत."
                : lang === "hi"
                ? "इनपुट भाव लोड नहीं हो सके।"
                : "Could not fetch input prices.";
            setError(err instanceof Error && err.message && err.message !== "Failed to fetch" ? err.message : fallbackErr);
          }
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };
    fetchPrices();
    return () => controller.abort();
  }, [farm.location.district, farm.location.latitude, farm.location.longitude, farm.area.acres, category, lang]);

  const { fertilizer, stage } = farm;
  const acresSafe = Math.max(fertilizer.area_acres, 0.01);
  const totalNpkKg = (fertilizer.nitrogen_kg + fertilizer.phosphorus_kg + fertilizer.potassium_kg).toFixed(1);
  const nPerAcre = (fertilizer.nitrogen_kg / acresSafe).toFixed(1);
  const pPerAcre = (fertilizer.phosphorus_kg / acresSafe).toFixed(1);
  const kPerAcre = (fertilizer.potassium_kg / acresSafe).toFixed(1);

  const localizedNote = fertilizer.note_i18n?.[lang] ?? fertilizer.note;

  const speakNpk = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const text = `${t.recommendedInput}: ${t.nitrogen} ${fertilizer.nitrogen_kg} ${t.kgUnit}, ${t.phosphorus} ${fertilizer.phosphorus_kg} ${t.kgUnit}, ${t.potassium} ${fertilizer.potassium_kg} ${t.kgUnit}. ${localizedNote}`;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = TTS_LOCALE[lang];
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="space-y-4">
      {/* Soil & Area Strip */}
      <section
        aria-label="Soil and area strip"
        className="rounded-2xl bg-white border border-[#C9C4B0] px-4 py-3 flex items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <p className="font-mono text-sm font-bold text-[#1F2414] tabular-nums">
            {farm.area.acres.toFixed(1)} {t.acres} ·{" "}
            {stage.days_after_sowing !== null ? `${t.dasPrefix} ${stage.days_after_sowing}` : stage.day_range}
          </p>
          <p className="text-xs text-[#495238]">
            {fertilizer.is_generic_estimate ? t.stageGuide : t.soilSpecific}
          </p>
        </div>
        {data && (
          <span className="shrink-0 rounded-full bg-[#F1EDE1] border border-[#C9C4B0] px-3 py-1 text-xs font-semibold text-[#556B2F]">
            {data.firecrawl_live ? t.liveCatalog : t.refCatalog}
          </span>
        )}
      </section>

      {/* Hero Area-Scaled NPK Summary Card */}
      <section aria-labelledby="hero-fert-heading" className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-semibold text-[#495238]">{t.recommendedInput}</span>
          <span className="font-mono text-xs text-[#495238] tabular-nums">
            {totalNpkKg} {t.kgUnit} {t.totalLabel}
          </span>
        </div>

        <article className="rounded-3xl bg-[#556B2F] text-white p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E2EFE9] text-[#1E3F31] px-3 py-1 text-xs font-semibold">
              <Clock className="h-3.5 w-3.5" />
              {farm.weather.spray_window_ok ? stage.stage_names[lang] : t.waitRain}
            </span>
            <span className="rounded-full bg-white/15 px-3 py-1 font-mono text-xs font-semibold text-white tabular-nums">
              {t.stageDose} · {farm.area.acres.toFixed(1)} {t.acres}
            </span>
          </div>

          <div id="hero-fert-heading" className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-white/10 p-3">
              <div className="text-[11px] text-white/80">{t.nitrogen}</div>
              <div className="font-mono text-xl font-bold text-white tabular-nums">
                {fertilizer.nitrogen_kg} {t.kgUnit}
              </div>
              <div className="font-mono text-[11px] text-[#F4B400] tabular-nums">
                {nPerAcre} {t.perAcre}
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <div className="text-[11px] text-white/80">{t.phosphorus}</div>
              <div className="font-mono text-xl font-bold text-white tabular-nums">
                {fertilizer.phosphorus_kg} {t.kgUnit}
              </div>
              <div className="font-mono text-[11px] text-[#F4B400] tabular-nums">
                {pPerAcre} {t.perAcre}
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <div className="text-[11px] text-white/80">{t.potassium}</div>
              <div className="font-mono text-xl font-bold text-white tabular-nums">
                {fertilizer.potassium_kg} {t.kgUnit}
              </div>
              <div className="font-mono text-[11px] text-[#F4B400] tabular-nums">
                {kPerAcre} {t.perAcre}
              </div>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-white/90 leading-relaxed">{localizedNote}</p>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={speakNpk}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-full bg-white text-[#556B2F] text-sm font-semibold hover:bg-[#F1EDE1] transition-colors"
            >
              {speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              <span>{speaking ? t.stopAudio : t.listen}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTrustOpen(true);
                window.requestAnimationFrame(() => {
                  window.setTimeout(() => {
                    trustRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }, 60);
                });
              }}
              className="inline-flex items-center justify-center min-h-[48px] px-5 rounded-full border border-white/30 text-white text-sm font-semibold hover:bg-white/10 transition-colors"
            >
              {t.whyThis}
            </button>
          </div>
        </article>
      </section>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {CATEGORY_LABELS.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`min-h-[40px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              category === cat.id
                ? "border-[#556B2F] bg-[#556B2F] text-white"
                : "border-[#C9C4B0] bg-white text-[#1F2414] hover:bg-[#F1EDE1]"
            }`}
          >
            {cat.labels[lang]}
          </button>
        ))}
      </div>

      {loading && (
        <div className="rounded-2xl border border-[#C9C4B0] bg-white p-6 flex items-center gap-2.5 text-sm text-[#495238]">
          <Loader2 className="h-4 w-4 animate-spin text-[#556B2F]" />
          {t.loading}
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-[#C65D36]/30 bg-[#FCE8E0] px-4 py-3 text-xs font-medium text-[#6D2812]">
          {error}
        </div>
      )}

      {/* Dealer Comparison List */}
      {!loading && data && (
        <>
          <section aria-labelledby="dealer-checklist-heading" className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <div>
                <h2 id="dealer-checklist-heading" className="text-base font-bold text-[#1F2414] flex items-center gap-2">
                  <FlaskConical className="h-4 w-4 text-[#556B2F]" />
                  {t.title}
                </h2>
                <p className="text-xs text-[#495238]">
                  {t.subtitlePrefix.trim()} {farm.location.district_names[lang]}.
                </p>
              </div>
              <span className="rounded-full bg-[#EAD9B5] px-2.5 py-0.5 font-mono text-xs text-[#495238] tabular-nums shrink-0">
                {data.items.length} {t.dealersLabel}
              </span>
            </div>

            {data.items.length === 0 ? (
              <div className="rounded-2xl border border-[#C9C4B0] bg-white p-5 text-sm text-[#495238]">
                {t.empty}
              </div>
            ) : (
              <div className="rounded-2xl bg-white border border-[#C9C4B0] divide-y divide-[#C9C4B0]">
                {data.items.map((item, idx) => {
                  const wholeUnits = Math.max(1, Math.ceil(item.recommended_units));
                  const wholeCost = Math.round(wholeUnits * item.unit_price_inr * 100) / 100;
                  return (
                  <div
                    key={`${item.product_id}-${item.dealer_id}`}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm sm:text-base font-bold text-[#1F2414]">
                          {localizeInputProduct(item.product_name, lang)}
                        </h3>
                        {idx === 0 && (
                          <span className="rounded-full bg-[#E2EFE9] text-[#1E3F31] px-2.5 py-0.5 text-[11px] font-semibold">
                            {t.bestTotal}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#495238]">
                        {localizeInputCategory(item.category, lang)} · {localizeInputUnit(item.unit, lang)}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#495238] pt-0.5">
                        <span className="inline-flex items-center gap-1 font-medium text-[#1F2414]">
                          <MapPin className="h-3.5 w-3.5 text-[#556B2F] shrink-0" />
                          <span>
                            {item.dealer_name}{" "}
                            <span className="whitespace-nowrap">
                              ({localizeTalukaName(item.dealer_taluka, lang)},{" "}
                              <span className="font-mono tabular-nums">
                                {item.distance_km} {lang === "mr" || lang === "hi" ? "किमी" : "km"}
                              </span>
                              )
                            </span>
                          </span>
                        </span>
                        <a
                          href={`tel:${item.dealer_phone}`}
                          className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#556B2F] hover:underline"
                        >
                          <Phone className="h-3 w-3" />
                          {item.dealer_phone}
                        </a>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-mono text-lg font-bold text-[#1F2414] tabular-nums">
                        ₹{wholeCost.toLocaleString("en-IN")}
                      </p>
                      <p className="font-mono text-xs text-[#556B2F] tabular-nums">
                        {wholeUnits} × ₹{item.unit_price_inr.toLocaleString("en-IN")}
                      </p>
                      {wholeUnits !== item.recommended_units && (
                        <p className="font-mono text-[10px] text-[#495238] tabular-nums">
                          ({lang === "mr" ? "आवश्यक" : lang === "hi" ? "आवश्यक" : "req."} {item.recommended_units})
                        </p>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Regulated MRP Note */}
          <div className="rounded-2xl bg-[#F1EDE1] border border-[#C9C4B0] p-3.5 flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-[#556B2F] shrink-0" />
            <p className="text-xs text-[#495238] leading-relaxed">{t.mrpNote}</p>
          </div>

          <div ref={trustRef}>
            <TrustPanel trust={data.trust} lang={lang} open={trustOpen} onOpenChange={setTrustOpen} />
          </div>
        </>
      )}
    </div>
  );
}
