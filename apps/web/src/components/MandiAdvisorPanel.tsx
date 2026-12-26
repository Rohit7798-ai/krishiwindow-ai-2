"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Award, Loader2, Lock, RefreshCw, Store, Volume2 } from "lucide-react";
import type { CropId, DistrictId, FarmContextResponse, Lang, MandiAdvisorItem, MandiAdvisorResponse } from "@/lib/types";
import { fetchWithRetry, readOfflineCache, writeOfflineCache } from "@/lib/network";
import { TrustPanel } from "./TrustPanel";
import { CROPS } from "@/lib/reference";
import { localizeDistrictName, localizeMonth } from "@/lib/i18n";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const SPEECH_LANG_MAP: Record<Lang, string> = {
  mr: "mr-IN",
  hi: "hi-IN",
  en: "en-IN",
};

type ScopeFilter = "all" | "local";
type SortKey = "modal_desc" | "max_desc" | "distance_asc";

const LABELS: Record<Lang, Record<string, string>> = {
  en: {
    title: "Market Price Comparison",
    subtitle: "Compare scraped modal prices across mandis for your planted crop.",
    plantedCrop: "Planted Crop",
    scopeLabel: "Scope",
    scopeAll: "All Districts",
    scopeLocal: "My District",
    sortLabel: "Sort by",
    sortModal: "Highest Modal Price",
    sortMax: "Highest Max Price",
    sortDistance: "Nearest Distance",
    loading: "Fetching mandi prices for comparison...",
    bestMarketToday: "Best Market Today",
    bestBadge: "Best Price",
    homeBadge: "Local Baseline",
    liveApiBadge: "Live API",
    liveBadge: "Live Scraped",
    refBadge: "Reference",
    variety: "Variety",
    updated: "Updated",
    refresh: "Refresh",
    modal: "Modal Price",
    minMax: "Min–Max",
    modalOnly: "Modal only",
    vsHome: "vs Local Mandi",
    vsSeasonal: "vs Seasonal Avg",
    comparisonBarTitle: "Price Comparison (₹/qtl)",
    allMandis: "All Mandis",
    mandisCount: "markets",
    kmAway: "km away",
    listen: "Listen",
    speaking: "Speaking...",
    whyThis: "Why this?",
    currentAvg: "Current Avg",
    peak: "Peak",
    seasonalAvg: "12-Month Seasonal Average (₹/qtl)",
    noLocalFallback: "No listed mandis in your district for this crop — showing all available markets.",
    unitQtl: "qtl",
  },
  mr: {
    title: "बाजारभाव तुलना",
    subtitle: "तुमच्या लावलेल्या पिकासाठी विविध मंड्यांमधील बाजारभावांची तुलना करा.",
    plantedCrop: "लावलेले पीक",
    scopeLabel: "व्याप्ती",
    scopeAll: "सर्व जिल्हे",
    scopeLocal: "माझा जिल्हा",
    sortLabel: "क्रम",
    sortModal: "सर्वाधिक सरासरी भाव",
    sortMax: "सर्वाधिक कमाल भाव",
    sortDistance: "जवळचे अंतर",
    loading: "तुलनेसाठी मंडी बाजारभाव आणत आहे...",
    bestMarketToday: "आजची सर्वोत्तम मंडी",
    bestBadge: "सर्वोत्तम भाव",
    homeBadge: "स्थानिक मंडी",
    liveApiBadge: "थेट सरकारी API",
    liveBadge: "थेट भाव",
    refBadge: "संदर्भ भाव",
    variety: "जात",
    updated: "दिनांक",
    refresh: "ताजे करा",
    modal: "सरासरी भाव",
    minMax: "किमान–कमाल",
    modalOnly: "फक्त सरासरी",
    vsHome: "स्थानिक मंडीच्या तुलनेत",
    vsSeasonal: "हंगामी सरासरीच्या तुलनेत",
    comparisonBarTitle: "भाव तुलना (₹/क्विं.)",
    allMandis: "सर्व मंड्या",
    mandisCount: "बाजार",
    kmAway: "किमी अंतरावर",
    listen: "ऐका",
    speaking: "वाचत आहे...",
    whyThis: "हे का?",
    currentAvg: "चालू सरासरी",
    peak: "कमाल",
    seasonalAvg: "१२ महिन्यांची हंगामी सरासरी (₹/क्विं.)",
    noLocalFallback: "या पिकासाठी तुमच्या जिल्ह्यात नोंदवलेली मंडी नाही — सर्व उपलब्ध मंड्या दाखवत आहे.",
    unitQtl: "क्विं.",
  },
  hi: {
    title: "मंडी भाव तुलना",
    subtitle: "आपकी बोई हुई फसल के लिए अलग-अलग मंडियों के भावों की तुलना करें।",
    plantedCrop: "बोई गई फसल",
    scopeLabel: "दायरा",
    scopeAll: "सभी जिले",
    scopeLocal: "मेरा जिला",
    sortLabel: "क्रम",
    sortModal: "उच्चतम मॉडल भाव",
    sortMax: "उच्चतम अधिकतम भाव",
    sortDistance: "सबसे नज़दीकी दूरी",
    loading: "तुलना के लिए मंडी भाव लाए जा रहे हैं...",
    bestMarketToday: "आज की सर्वश्रेष्ठ मंडी",
    bestBadge: "सर्वश्रेष्ठ भाव",
    homeBadge: "स्थानीय मंडी",
    liveApiBadge: "लाइव सरकारी API",
    liveBadge: "लाइव भाव",
    refBadge: "संदर्भ भाव",
    variety: "किस्म",
    updated: "दिनांक",
    refresh: "ताज़ा करें",
    modal: "मॉडल भाव",
    minMax: "न्यूनतम–अधिकतम",
    modalOnly: "केवल मॉडल",
    vsHome: "स्थानीय मंडी की तुलना में",
    vsSeasonal: "मौसमी औसत की तुलना में",
    comparisonBarTitle: "भाव तुलना (₹/क्विं.)",
    allMandis: "सभी मंडियां",
    mandisCount: "मंडियां",
    kmAway: "किमी दूर",
    listen: "सुनें",
    speaking: "बोल रहा है...",
    whyThis: "यह क्यों?",
    currentAvg: "वर्तमान औसत",
    peak: "उच्चतम",
    seasonalAvg: "12-माह का मौसमी औसत (₹/क्विं.)",
    noLocalFallback: "इस फसल के लिए आपके जिले में सूचीबद्ध मंडी नहीं है — सभी उपलब्ध मंडियां दिखाई जा रही हैं।",
    unitQtl: "क्विं.",
  },
};

interface Props {
  lang: Lang;
  farm: FarmContextResponse;
  filterOverride?: { crop_id?: CropId; district?: DistrictId; quantity_qtl?: number } | null;
}

function formatSigned(val: number | null | undefined, suffix = ""): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  const sign = val > 0 ? "+" : "";
  return `${sign}${val.toLocaleString("en-IN")}${suffix}`;
}

export function MandiAdvisorPanel({ lang, farm }: Props) {
  const t = LABELS[lang];
  // ponytail: Market Price Comparison is locked to the farmer's planted crop only (farm.crop_id).
  const plantedCrop: CropId = farm.crop_id;
  const farmerDistrict: DistrictId = farm.location.district;

  const [scope, setScope] = useState<ScopeFilter>("all");
  const [sortBy, setSortBy] = useState<SortKey>("modal_desc");
  const [refreshTick, setRefreshTick] = useState(0);
  const [data, setData] = useState<MandiAdvisorResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [trustOpen, setTrustOpen] = useState(false);
  const trustRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    const cacheKey = `kw2_mandi_cmp_${farmerDistrict}_${plantedCrop}`;
    const fetchComparison = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          crop_id: plantedCrop,
          district: farmerDistrict,
          lat: farm.location.latitude.toString(),
          lon: farm.location.longitude.toString(),
        });
        if (refreshTick > 0) {
          params.set("force_refresh", "true");
        }
        const res = await fetchWithRetry(`${API_BASE}/api/v1/mandi/advisor?${params.toString()}`, {
          signal: controller.signal,
        });
        const json: MandiAdvisorResponse = await res.json();
        setData(json);
        writeOfflineCache(cacheKey, json);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          const cached = readOfflineCache<MandiAdvisorResponse>(cacheKey);
          if (cached) {
            setData(cached);
          } else {
            const fallbackErr =
              lang === "mr"
                ? "बाजारभाव तुलना लोड होऊ शकली नाही."
                : lang === "hi"
                ? "मंडी भाव तुलना लोड नहीं हो सकी।"
                : "Could not load market price comparison.";
            setError(err instanceof Error && err.message && err.message !== "Failed to fetch" ? err.message : fallbackErr);
          }
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };
    void fetchComparison();
    return () => controller.abort();
  }, [plantedCrop, farmerDistrict, farm.location.latitude, farm.location.longitude, lang, refreshTick]);

  const { displayedMandis, usedLocalFallback, bestModalMandi, maxModalPrice } = useMemo(() => {
    if (!data) {
      return {
        displayedMandis: [] as MandiAdvisorItem[],
        usedLocalFallback: false,
        bestModalMandi: null as MandiAdvisorItem | null,
        maxModalPrice: 1,
      };
    }
    const localRows = data.mandis.filter((m) => m.district === farmerDistrict);
    const fallback = scope === "local" && localRows.length === 0;
    const base = scope === "local" && localRows.length > 0 ? [...localRows] : [...data.mandis];

    base.sort((a, b) => {
      if (sortBy === "distance_asc") return a.distance_km - b.distance_km;
      if (sortBy === "max_desc") {
        const am = a.max_price_per_qtl_inr ?? a.modal_price_per_qtl_inr;
        const bm = b.max_price_per_qtl_inr ?? b.modal_price_per_qtl_inr;
        return bm - am;
      }
      return b.modal_price_per_qtl_inr - a.modal_price_per_qtl_inr;
    });

    const best =
      data.best_modal_mandi ??
      [...data.mandis].sort((a, b) => b.modal_price_per_qtl_inr - a.modal_price_per_qtl_inr)[0] ??
      data.best_mandi;
    const maxP = Math.max(...data.mandis.map((m) => m.modal_price_per_qtl_inr), 1);
    return { displayedMandis: base, usedLocalFallback: fallback, bestModalMandi: best, maxModalPrice: maxP };
  }, [data, scope, sortBy, farmerDistrict]);

  const handleListen = () => {
    if (!data || !bestModalMandi || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const diff = bestModalMandi.diff_vs_home_inr ?? 0;
    const home = data.home_mandi_name ?? "";
    const cropName = CROPS[plantedCrop].names[lang];
    let summary: string;
    if (lang === "mr") {
      summary = `${cropName} साठी आजची सर्वोत्तम मंडी ${bestModalMandi.name} आहे. सरासरी भाव ${bestModalMandi.modal_price_per_qtl_inr} रुपये प्रति क्विंटल आहे.`;
      if (diff > 0 && home) summary += ` ${home} पेक्षा ${diff} रुपये जास्त.`;
    } else if (lang === "hi") {
      summary = `${cropName} के लिए आज की सर्वश्रेष्ठ मंडी ${bestModalMandi.name} है। मॉडल भाव ${bestModalMandi.modal_price_per_qtl_inr} रुपये प्रति क्विंटल है।`;
      if (diff > 0 && home) summary += ` ${home} से ${diff} रुपये अधिक।`;
    } else {
      summary = `Best market today for ${cropName} is ${bestModalMandi.name} at ₹${bestModalMandi.modal_price_per_qtl_inr} per quintal.`;
      if (diff > 0 && home) summary += ` That is ₹${diff} more than ${home}.`;
    }
    const utter = new SpeechSynthesisUtterance(summary);
    utter.lang = SPEECH_LANG_MAP[lang];
    setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls (Crop locked to farmer's planted crop) */}
      <section className="rounded-2xl border border-[#C9C4B0] bg-white p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-base font-bold text-[#1F2414]">
              <Store className="h-5 w-5 text-[#556B2F] shrink-0" />
              <span>{t.title}</span>
            </h3>
            <p className="mt-0.5 text-xs text-[#495238]">{t.subtitle}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E2EFE9] border border-[#477A65]/25 px-3 py-1.5 text-xs font-bold text-[#1E3F31]">
              <Lock className="h-3.5 w-3.5" />
              {t.plantedCrop}: {CROPS[plantedCrop].names[lang]}
            </span>
            <button
              type="button"
              onClick={() => setRefreshTick((n) => n + 1)}
              disabled={loading}
              aria-label={t.refresh}
              title={t.refresh}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C9C4B0] bg-[#F1EDE1] px-2.5 py-1.5 text-xs font-semibold text-[#1F2414] hover:bg-white active:scale-95 disabled:opacity-60 transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#556B2F] ${loading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">{t.refresh}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="flex items-center gap-2 text-xs font-semibold text-[#495238]">
            <span className="shrink-0 w-14">{t.scopeLabel}:</span>
            <select
              aria-label={t.scopeLabel}
              value={scope}
              onChange={(e) => setScope(e.target.value as ScopeFilter)}
              className="h-11 w-full rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3 py-2 text-xs font-semibold text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
            >
              <option value="all">{t.scopeAll}</option>
              <option value="local">{t.scopeLocal} ({localizeDistrictName(farmerDistrict, lang)})</option>
            </select>
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold text-[#495238]">
            <span className="shrink-0 w-14">{t.sortLabel}:</span>
            <select
              aria-label={t.sortLabel}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-11 w-full rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3 py-2 text-xs font-semibold text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
            >
              <option value="modal_desc">{t.sortModal}</option>
              <option value="max_desc">{t.sortMax}</option>
              <option value="distance_asc">{t.sortDistance}</option>
            </select>
          </label>
        </div>

        {usedLocalFallback && (
          <p className="text-[11px] font-medium text-[#6D2812] bg-[#FCE8E0] rounded-xl px-3 py-2">
            {t.noLocalFallback}
          </p>
        )}
      </section>

      {loading && (
        <div className="rounded-2xl border border-[#C9C4B0] bg-white p-5 flex items-center gap-2 text-sm text-[#495238]">
          <Loader2 className="h-4 w-4 animate-spin text-[#556B2F]" />
          {t.loading}
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-[#C65D36]/30 bg-[#FCE8E0] px-4 py-3 text-xs font-medium text-[#6D2812]">
          {error}
        </div>
      )}

      {!loading && data && bestModalMandi && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Best Market Today Hero Card */}
            <article className="rounded-2xl bg-[#556B2F] text-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E2EFE9] text-[#1E3F31] px-3 py-1 text-xs font-bold uppercase tracking-wide">
                  <Award className="h-3.5 w-3.5" />
                  {t.bestMarketToday}
                </span>
                <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                  {bestModalMandi.price_source === "data_gov_live"
                    ? t.liveApiBadge
                    : bestModalMandi.price_source === "firecrawl_live"
                    ? t.liveBadge
                    : t.refBadge}
                </span>
              </div>

              <div className="space-y-1">
                <h4 className="text-xl font-bold text-white">{bestModalMandi.name}</h4>
                <div className="text-xs text-white/80">
                  {localizeDistrictName(bestModalMandi.district, lang)} · {bestModalMandi.distance_km} {t.kmAway}
                  {bestModalMandi.variety ? ` · ${t.variety}: ${bestModalMandi.variety}` : ""}
                  {bestModalMandi.arrival_date ? ` · ${t.updated}: ${bestModalMandi.arrival_date}` : ""}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="text-[11px] text-white/75">{t.modal}</div>
                  <div className="mt-0.5 text-lg font-mono font-bold tabular-nums text-white">
                    ₹{bestModalMandi.modal_price_per_qtl_inr.toLocaleString("en-IN")}/{t.unitQtl}
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="text-[11px] text-white/75">{t.minMax}</div>
                  <div className="mt-0.5 text-sm font-mono font-bold tabular-nums text-white">
                    {bestModalMandi.min_price_per_qtl_inr != null && bestModalMandi.max_price_per_qtl_inr != null
                      ? `₹${bestModalMandi.min_price_per_qtl_inr.toLocaleString("en-IN")} – ₹${bestModalMandi.max_price_per_qtl_inr.toLocaleString("en-IN")}`
                      : t.modalOnly}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/90 font-mono tabular-nums">
                <span>
                  {t.vsHome} ({data.home_mandi_name}):{" "}
                  <strong>
                    {bestModalMandi.diff_vs_home_inr === 0
                      ? "—"
                      : `₹${formatSigned(bestModalMandi.diff_vs_home_inr)} (${formatSigned(bestModalMandi.diff_vs_home_pct, "%")})`}
                  </strong>
                </span>
                <span>
                  {t.vsSeasonal}: <strong>{formatSigned(bestModalMandi.vs_seasonal_avg_pct, "%")}</strong>
                </span>
              </div>

              <footer className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleListen}
                  className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-full bg-white text-[#556B2F] text-sm font-semibold hover:bg-[#F1EDE1] active:scale-95 transition-transform"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>{speaking ? t.speaking : t.listen}</span>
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
                  className="inline-flex items-center justify-center min-h-[48px] px-5 rounded-full border border-white/30 text-white text-sm font-semibold hover:bg-white/10 active:scale-95 transition-transform"
                >
                  {t.whyThis}
                </button>
              </footer>
            </article>

            {/* Price Comparison Horizontal Bar Chart */}
            <section className="rounded-2xl border border-[#C9C4B0] bg-white p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[#1F2414]">{t.comparisonBarTitle}</h4>
                <span className="rounded-full bg-[#EAD9B5] px-2.5 py-0.5 text-xs font-mono tabular-nums text-[#495238]">
                  {displayedMandis.length} {t.mandisCount}
                </span>
              </div>
              <div className="space-y-3">
                {displayedMandis.map((m) => {
                  const pct = Math.max(12, Math.round((m.modal_price_per_qtl_inr / maxModalPrice) * 100));
                  const isBest = m.name === bestModalMandi.name;
                  const isHome = m.name === data.home_mandi_name;
                  return (
                    <div key={m.name} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#1F2414] truncate">
                          {m.name}
                          {isHome ? ` (${t.homeBadge})` : ""}
                        </span>
                        <span className="font-mono font-bold tabular-nums text-[#1F2414] shrink-0">
                          ₹{m.modal_price_per_qtl_inr.toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="h-3 w-full rounded-full bg-[#F1EDE1] overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full rounded-full transition-all ${
                            isBest ? "bg-[#556B2F]" : isHome ? "bg-[#929B55]" : "bg-[#C9C4B0]"
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Sortable All Mandis Comparison List */}
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h4 className="text-sm font-bold text-[#1F2414]">{t.allMandis}</h4>
              <span className="rounded-full bg-[#EAD9B5] px-2.5 py-0.5 text-xs font-mono tabular-nums text-[#495238]">
                {displayedMandis.length} {t.mandisCount}
              </span>
            </div>

            <div className="rounded-2xl border border-[#C9C4B0] bg-white divide-y divide-[#C9C4B0] overflow-hidden">
              {displayedMandis.map((m, idx) => {
                const isBest = m.name === bestModalMandi.name;
                const isHome = m.name === data.home_mandi_name;
                const diffInr = m.diff_vs_home_inr ?? 0;
                const diffColor =
                  diffInr > 0 ? "text-[#1E3F31]" : diffInr < 0 ? "text-[#6D2812]" : "text-[#495238]";
                return (
                  <div key={m.name} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold text-[#495238]">#{idx + 1}</span>
                        <span className="font-semibold text-sm text-[#1F2414]">{m.name}</span>
                        {isBest && (
                          <span className="rounded-full bg-[#E2EFE9] px-2 py-0.5 text-[11px] font-semibold text-[#1E3F31]">
                            {t.bestBadge}
                          </span>
                        )}
                        {isHome && (
                          <span className="rounded-full bg-[#EAD9B5] px-2 py-0.5 text-[11px] font-semibold text-[#495238]">
                            {t.homeBadge}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            m.price_source === "data_gov_live" || m.price_source === "firecrawl_live"
                              ? "bg-[#E2EFE9] text-[#1E3F31]"
                              : "bg-[#F1EDE1] text-[#495238]"
                          }`}
                        >
                          {m.price_source === "data_gov_live"
                            ? t.liveApiBadge
                            : m.price_source === "firecrawl_live"
                            ? t.liveBadge
                            : t.refBadge}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#495238]">
                        <span>{localizeDistrictName(m.district, lang)}</span>
                        <span className="font-mono tabular-nums">
                          {m.distance_km} {t.kmAway}
                        </span>
                        <span className="font-mono tabular-nums">
                          {t.minMax}:{" "}
                          {m.min_price_per_qtl_inr != null && m.max_price_per_qtl_inr != null
                            ? `₹${m.min_price_per_qtl_inr.toLocaleString("en-IN")}–₹${m.max_price_per_qtl_inr.toLocaleString("en-IN")}`
                            : t.modalOnly}
                        </span>
                        {m.variety && <span>{t.variety}: {m.variety}</span>}
                        {m.arrival_date && <span className="font-mono tabular-nums">{t.updated}: {m.arrival_date}</span>}
                      </div>
                    </div>

                    <div className="sm:text-right shrink-0 space-y-0.5">
                      <div className="text-base font-mono font-bold tabular-nums text-[#1F2414]">
                        ₹{m.modal_price_per_qtl_inr.toLocaleString("en-IN")}/{t.unitQtl}
                      </div>
                      <div className={`text-[11px] font-mono font-semibold tabular-nums ${diffColor}`}>
                        {isHome
                          ? t.homeBadge
                          : `${t.vsHome}: ₹${formatSigned(m.diff_vs_home_inr)} (${formatSigned(m.diff_vs_home_pct, "%")})`}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[#495238]">
                        {t.vsSeasonal}: {formatSigned(m.vs_seasonal_avg_pct, "%")}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 12-Month Seasonal Bar Chart */}
          <section className="rounded-2xl border border-[#C9C4B0] bg-white p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-[#1F2414]">{t.seasonalAvg}</h4>
              <div className="flex items-center gap-3 text-[11px] font-medium text-[#495238]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#556B2F]" />
                  {t.peak}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#929B55]" />
                  {t.currentAvg}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 items-end pt-2">
              {(() => {
                const maxPrice = Math.max(
                  ...data.sell_or_store.monthly_averages.map((m) => m.avg_modal_price_inr),
                  1
                );
                return data.sell_or_store.monthly_averages.map((m) => {
                  const heightPct = Math.max(18, Math.round((m.avg_modal_price_inr / maxPrice) * 100));
                  const isPeak = m.month === data.sell_or_store.peak_month;
                  const isCurrent = m.month === data.sell_or_store.current_month;
                  return (
                    <div
                      key={m.month}
                      className="flex flex-col items-center gap-1"
                      title={`${m.month_label}: ₹${m.avg_modal_price_inr}`}
                    >
                      <span className="text-[10px] font-mono tabular-nums text-[#495238]">
                        {(m.avg_modal_price_inr / 1000).toFixed(1)}k
                      </span>
                      <div className="h-20 w-full flex items-end justify-center">
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full rounded-t-md transition-all ${
                            isPeak ? "bg-[#556B2F]" : isCurrent ? "bg-[#929B55]" : "bg-[#DAD4BE]"
                          }`}
                        />
                      </div>
                      <span className="text-[11px] font-mono font-medium text-[#495238]">
                        {localizeMonth(m.month_label, lang)}
                      </span>
                    </div>
                  );
                });
              })()}
            </div>
          </section>

          <div ref={trustRef} className="rounded-2xl border border-[#C9C4B0] bg-white px-4 py-3">
            <TrustPanel trust={data.trust} lang={lang} open={trustOpen} onOpenChange={setTrustOpen} />
          </div>
        </>
      )}
    </div>
  );
}
