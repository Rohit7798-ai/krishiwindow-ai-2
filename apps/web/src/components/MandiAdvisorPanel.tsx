"use client";

import { useEffect, useRef, useState } from "react";
import { Award, Loader2, Store, TrendingUp, Volume2 } from "lucide-react";
import type { FarmContextResponse, Lang, MandiAdvisorResponse } from "@/lib/types";
import { fetchWithRetry, readOfflineCache, writeOfflineCache } from "@/lib/network";
import { TrustPanel } from "./TrustPanel";
import { CROPS, DISTRICTS } from "@/lib/reference";
import {
  localizeDistrictName,
  localizeMandiAction,
  localizeMandiRationale,
  localizeMonth,
} from "@/lib/i18n";
import type { CropId, DistrictId } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const SPEECH_LANG_MAP: Record<Lang, string> = {
  mr: "mr-IN",
  hi: "hi-IN",
  en: "en-IN",
};

const LABELS: Record<Lang, Record<string, string>> = {
  en: {
    title: "Best-Mandi Finder & Sell-or-Store Advisor",
    subtitle: "Net price = modal mandi price minus estimated transport cost from your farm.",
    lotSize: "Lot Size (qtl):",
    loading: "Calculating net mandi realizations and seasonal trends...",
    bestNetMandi: "Best Net Mandi",
    bestNetBadge: "Best net",
    nearbyMandis: "Nearby mandis (net price)",
    mandisCount: "mandis",
    kmAway: "km away",
    modal: "Modal",
    transport: "Transport",
    netPrice: "Net Price",
    estNetRevenue: "Est. Net Revenue",
    advisorTitle: "Sell-or-Store Advisor",
    listen: "Listen",
    speaking: "Speaking...",
    whyThis: "Why this?",
    currentAvg: "Current Avg",
    nextMonth: "Next Month",
    peak: "Peak",
    seasonalAvg: "Seasonal Monthly Average (₹/qtl)",
  },
  mr: {
    title: "सर्वोत्तम मंडी व विक्री-साठवण सल्लागार",
    subtitle: "निव्वळ भाव = बाजार समितीचा सर्वसाधारण भाव वजा शेतापासूनचा वाहतूक खर्च.",
    lotSize: "माल प्रमाण (क्विंटल):",
    loading: "निव्वळ मंडी भाव व हंगामी कल मोजत आहे...",
    bestNetMandi: "सर्वोत्तम निव्वळ मंडी",
    bestNetBadge: "सर्वोत्तम निव्वळ",
    nearbyMandis: "जवळच्या मंड्या (निव्वळ भाव)",
    mandisCount: "मंड्या",
    kmAway: "किमी अंतरावर",
    modal: "सरासरी भाव",
    transport: "वाहतूक",
    netPrice: "निव्वळ भाव",
    estNetRevenue: "अंदाजे निव्वळ उत्पन्न",
    advisorTitle: "विक्री किंवा साठवण सल्ला",
    listen: "ऐका",
    speaking: "वाचत आहे...",
    whyThis: "हे का?",
    currentAvg: "चालू सरासरी",
    nextMonth: "पुढील महिना",
    peak: "कमाल भाव",
    seasonalAvg: "हंगामी मासिक सरासरी (₹/क्विं.)",
  },
  hi: {
    title: "सर्वश्रेष्ठ मंडी व बेचें-रोकें सलाहकार",
    subtitle: "शुद्ध भाव = मंडी का मॉडल भाव घटा खेत से अनुमानित परिवहन खर्च।",
    lotSize: "मात्रा (क्विंटल):",
    loading: "शुद्ध मंडी भाव व मौसमी रुझान की गणना हो रही है...",
    bestNetMandi: "सर्वश्रेष्ठ शुद्ध मंडी",
    bestNetBadge: "सर्वश्रेष्ठ शुद्ध",
    nearbyMandis: "नज़दीकी मंडियां (शुद्ध भाव)",
    mandisCount: "मंडियां",
    kmAway: "किमी दूर",
    modal: "मॉडल भाव",
    transport: "परिवहन",
    netPrice: "शुद्ध भाव",
    estNetRevenue: "अनुमानित शुद्ध आय",
    advisorTitle: "बेचें या रोकें सलाहकार",
    listen: "सुनें",
    speaking: "बोल रहा है...",
    whyThis: "यह क्यों?",
    currentAvg: "वर्तमान औसत",
    nextMonth: "अगला महीना",
    peak: "उच्चतम",
    seasonalAvg: "मौसमी मासिक औसत (₹/क्विं.)",
  },
};

interface Props {
  lang: Lang;
  farm: FarmContextResponse;
  filterOverride?: { crop_id?: CropId; district?: DistrictId; quantity_qtl?: number } | null;
}

export function MandiAdvisorPanel({ lang, farm, filterOverride }: Props) {
  const t = LABELS[lang];
  const [selectedCrop, setSelectedCrop] = useState<CropId>(filterOverride?.crop_id ?? farm.crop_id);
  const [selectedDistrict, setSelectedDistrict] = useState<DistrictId>(
    filterOverride?.district ?? farm.location.district
  );
  const [quantityQtl, setQuantityQtl] = useState<string>(() =>
    String(filterOverride?.quantity_qtl ?? Math.max(10, Math.round(farm.area.acres * 15)))
  );

  useEffect(() => {
    if (!filterOverride) return;
    if (filterOverride.crop_id) setSelectedCrop(filterOverride.crop_id);
    if (filterOverride.district) setSelectedDistrict(filterOverride.district);
    if (filterOverride.quantity_qtl) setQuantityQtl(String(filterOverride.quantity_qtl));
  }, [filterOverride]);
  const [data, setData] = useState<MandiAdvisorResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [trustOpen, setTrustOpen] = useState(false);
  const trustRef = useRef<HTMLDivElement>(null);

  const rawNum = Number(quantityQtl);
  const parsedQty = Number.isFinite(rawNum) && rawNum >= 1 ? rawNum : 10;

  useEffect(() => {
    const controller = new AbortController();
    const useFarmCoords = selectedDistrict === farm.location.district;
    const reqLat = useFarmCoords ? farm.location.latitude : DISTRICTS[selectedDistrict].talukas[0].lat;
    const reqLon = useFarmCoords ? farm.location.longitude : DISTRICTS[selectedDistrict].talukas[0].lon;
    const cacheKey = `kw2_mandi_${selectedDistrict}_${selectedCrop}_${parsedQty}`;
    const fetchAdvisor = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          crop_id: selectedCrop,
          district: selectedDistrict,
          lat: reqLat.toString(),
          lon: reqLon.toString(),
          quantity_qtl: parsedQty.toString(),
        });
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
                ? "बाजारभाव सल्ला लोड होऊ शकला नाही."
                : lang === "hi"
                ? "मंडी सलाह लोड नहीं हो सकी।"
                : "Could not load mandi advisor.";
            setError(err instanceof Error && err.message && err.message !== "Failed to fetch" ? err.message : fallbackErr);
          }
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };
    const timer = window.setTimeout(() => {
      void fetchAdvisor();
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [selectedCrop, selectedDistrict, farm.location.district, farm.location.latitude, farm.location.longitude, parsedQty, lang]);

  const adviceBadgeStyle = (rec: string) => {
    if (rec === "SELL") return "bg-[#E2EFE9] text-[#1E3F31]";
    if (rec === "HOLD") return "bg-[#FCE8E0] text-[#6D2812]";
    return "bg-[#E2EFE9] text-[#1E3F31]";
  };

  const handleListen = () => {
    if (!data || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const summary = `${localizeMandiAction(data.sell_or_store.recommendation, lang)}. ${localizeMandiRationale(data, lang)}`;
    const utter = new SpeechSynthesisUtterance(summary);
    utter.lang = SPEECH_LANG_MAP[lang];
    setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="space-y-5">
      {/* Crop, District & Quantity Filter Bar */}
      <section className="rounded-2xl border border-[#C9C4B0] bg-white p-4 sm:p-5 flex flex-col gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#1F2414]">
            <Store className="h-5 w-5 text-[#556B2F] shrink-0" />
            <span>
              {t.title} ({CROPS[selectedCrop].names[lang]})
            </span>
          </h3>
          <p className="mt-0.5 text-xs text-[#495238]">{t.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            aria-label={lang === "mr" ? "पीक निवडा" : lang === "hi" ? "फसल चुनें" : "Crop filter"}
            value={selectedCrop}
            onChange={(e) => setSelectedCrop(e.target.value as CropId)}
            className="h-11 rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3 py-2 text-xs font-semibold text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
          >
            {(Object.keys(CROPS) as CropId[]).map((cId) => (
              <option key={cId} value={cId}>
                {CROPS[cId].names[lang]}
              </option>
            ))}
          </select>

          <select
            aria-label={lang === "mr" ? "जिल्हा निवडा" : lang === "hi" ? "जिला चुनें" : "District filter"}
            value={selectedDistrict}
            onChange={(e) => setSelectedDistrict(e.target.value as DistrictId)}
            className="h-11 rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3 py-2 text-xs font-semibold text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
          >
            {(Object.keys(DISTRICTS) as DistrictId[]).map((dId) => (
              <option key={dId} value={dId}>
                {DISTRICTS[dId].names[lang]}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 text-xs font-semibold text-[#495238]">
            <span className="shrink-0">{t.lotSize}</span>
            <input
              type="number"
              min={1}
              max={5000}
              value={quantityQtl}
              onChange={(e) => setQuantityQtl(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3 text-sm font-mono font-bold tabular-nums text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
            />
          </label>
        </div>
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

      {!loading && data && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Deep Aubergine Hero Sell-or-Store Card */}
            <article className="rounded-2xl bg-[#556B2F] text-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${adviceBadgeStyle(
                    data.sell_or_store.recommendation
                  )}`}
                >
                  <TrendingUp className="h-3.5 w-3.5" />
                  {localizeMandiAction(data.sell_or_store.recommendation, lang)}
                </span>
                <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-mono tabular-nums text-white">
                  {data.sell_or_store.expected_price_change_pct >= 0 ? "+" : ""}
                  {data.sell_or_store.expected_price_change_pct}% · {t.peak}{" "}
                  {localizeMonth(data.sell_or_store.peak_month_label, lang)}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-white/75">
                  {t.advisorTitle}
                </div>
                <p className="text-sm sm:text-base text-white/95 leading-relaxed">
                  {localizeMandiRationale(data, lang)}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-white/10 p-2.5">
                  <div className="text-[11px] text-white/75">{t.currentAvg}</div>
                  <div className="mt-0.5 text-sm font-mono font-bold tabular-nums text-white">
                    ₹{data.sell_or_store.current_month_avg_inr.toLocaleString("en-IN")}
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 p-2.5">
                  <div className="text-[11px] text-white/75">{t.nextMonth}</div>
                  <div className="mt-0.5 text-sm font-mono font-bold tabular-nums text-white">
                    ₹{data.sell_or_store.next_month_avg_inr.toLocaleString("en-IN")}
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 p-2.5">
                  <div className="text-[11px] text-white/75">
                    {t.peak} ({localizeMonth(data.sell_or_store.peak_month_label, lang)})
                  </div>
                  <div className="mt-0.5 text-sm font-mono font-bold tabular-nums text-[#E2EFE9]">
                    ₹{data.sell_or_store.peak_month_avg_inr.toLocaleString("en-IN")}
                  </div>
                </div>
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

            {/* Best Mandi Highlight + divide-y Nearby Mandis */}
            <div className="space-y-4">
              <article className="rounded-2xl border border-[#C9C4B0] bg-white p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#1E3F31] bg-[#E2EFE9] px-2.5 py-1 rounded-full">
                      <Award className="h-3.5 w-3.5" />
                      {t.bestNetMandi}
                    </span>
                    {data.firecrawl_live && (
                      <span className="rounded-full bg-[#E2EFE9] text-[#1E3F31] px-2.5 py-0.5 text-[11px] font-semibold">
                        {lang === "mr" ? "थेट बाजारभाव" : lang === "hi" ? "लाइव मंडी भाव" : "Live Market Price"}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-[#495238]">
                    {data.best_mandi.distance_km} {t.kmAway}
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-lg font-bold text-[#1F2414]">{data.best_mandi.name}</h4>
                  <div className="text-sm font-mono font-bold tabular-nums text-[#556B2F]">
                    {t.estNetRevenue} ({data.quantity_qtl} {lang === "en" ? "qtl" : "क्विंटल"}): ₹
                    {data.best_mandi.est_net_revenue_inr.toLocaleString("en-IN")}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-[#F1EDE1] border border-[#C9C4B0] p-2.5">
                    <div className="text-[11px] text-[#495238]">{t.modal}</div>
                    <div className="mt-0.5 text-sm font-mono font-bold tabular-nums text-[#1F2414]">
                      ₹{data.best_mandi.modal_price_per_qtl_inr.toLocaleString("en-IN")}/{lang === "en" ? "qtl" : "क्विंटल"}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F1EDE1] border border-[#C9C4B0] p-2.5">
                    <div className="text-[11px] text-[#495238]">{t.transport}</div>
                    <div className="mt-0.5 text-sm font-mono font-bold tabular-nums text-[#C65D36]">
                      -₹{data.best_mandi.transport_cost_per_qtl_inr.toLocaleString("en-IN")}/{lang === "en" ? "qtl" : "क्विंटल"}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#E2EFE9] border border-[#477A65]/25 p-2.5">
                    <div className="text-[11px] text-[#1E3F31]">{t.netPrice}</div>
                    <div className="mt-0.5 text-sm font-mono font-bold tabular-nums text-[#1E3F31]">
                      ₹{data.best_mandi.net_price_per_qtl_inr.toLocaleString("en-IN")}/{lang === "en" ? "qtl" : "क्विंटल"}
                    </div>
                  </div>
                </div>
              </article>

              {/* Nearby Mandis divide-y Checklist */}
              <section className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <h4 className="text-sm font-bold text-[#1F2414]">{t.nearbyMandis}</h4>
                  <span className="rounded-full bg-[#EAD9B5] px-2.5 py-0.5 text-xs font-mono tabular-nums text-[#495238]">
                    {data.mandis.length} {t.mandisCount}
                  </span>
                </div>

                <div className="rounded-2xl border border-[#C9C4B0] bg-white divide-y divide-[#C9C4B0] overflow-hidden">
                  {data.mandis.map((m) => {
                    const isBest = m.name === data.best_mandi.name;
                    return (
                      <div key={m.name} className="p-4 flex items-center justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm text-[#1F2414]">{m.name}</span>
                            {isBest && (
                              <span className="rounded-full bg-[#E2EFE9] px-2 py-0.5 text-[11px] font-semibold text-[#1E3F31]">
                                {t.bestNetBadge}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#495238]">
                            {localizeDistrictName(m.district, lang)} ·{" "}
                            <span className="font-mono tabular-nums">
                              {m.distance_km} {lang === "mr" ? "किमी" : lang === "hi" ? "किमी" : "km"} · {t.transport}{" "}
                              <span className="whitespace-nowrap">
                                -₹{m.transport_cost_per_qtl_inr}/{lang === "en" ? "qtl" : "क्विंटल"}
                              </span>
                            </span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-base font-mono font-bold tabular-nums text-[#1F2414]">
                            ₹{m.net_price_per_qtl_inr.toLocaleString("en-IN")}/{lang === "en" ? "qtl" : "क्विंटल"}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[#495238]">
                            {t.modal} ₹{m.modal_price_per_qtl_inr.toLocaleString("en-IN")} · ₹
                            {m.est_net_revenue_inr.toLocaleString("en-IN")}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>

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
