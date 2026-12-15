"use client";

import { useEffect, useRef, useState } from "react";
import { Award, Loader2, Store, TrendingUp, Volume2 } from "lucide-react";
import type { FarmContextResponse, Lang, MandiAdvisorResponse } from "@/lib/types";
import { fetchWithRetry, readOfflineCache, writeOfflineCache } from "@/lib/network";
import { TrustPanel } from "./TrustPanel";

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
}

export function MandiAdvisorPanel({ lang, farm }: Props) {
  const t = LABELS[lang];
  const [quantityQtl, setQuantityQtl] = useState<string>("10");
  const [data, setData] = useState<MandiAdvisorResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [trustOpen, setTrustOpen] = useState(false);
  const trustRef = useRef<HTMLDivElement>(null);

  const rawNum = Number(quantityQtl);
  const parsedQty = Number.isFinite(rawNum) && rawNum >= 1 ? rawNum : 10;

  useEffect(() => {
    const controller = new AbortController();
    const cacheKey = `kw2_mandi_${farm.location.district}_${farm.crop_id}_${parsedQty}`;
    const fetchAdvisor = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          crop_id: farm.crop_id,
          district: farm.location.district,
          lat: farm.location.latitude.toString(),
          lon: farm.location.longitude.toString(),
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
            setError(err instanceof Error ? err.message : "Could not load mandi advisor.");
          }
        }
      } finally {
        setLoading(false);
      }
    };
    fetchAdvisor();
    return () => controller.abort();
  }, [farm.crop_id, farm.location.district, farm.location.latitude, farm.location.longitude, parsedQty]);

  const adviceBadgeStyle = (rec: string) => {
    if (rec === "SELL") return "bg-[#DCFCE7] text-[#14532D]";
    if (rec === "HOLD") return "bg-[#FEF3C7] text-[#78350F]";
    return "bg-[#FFDCC3] text-[#4D2600]";
  };

  const handleListen = () => {
    if (!data || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const summary = `${data.sell_or_store.recommendation.replace("_", " ")}. ${data.sell_or_store.rationale}`;
    const utter = new SpeechSynthesisUtterance(summary);
    utter.lang = SPEECH_LANG_MAP[lang];
    setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="space-y-5">
      {/* Quantity Bar */}
      <section className="rounded-2xl border border-[#CFC3CE] bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#1E1A1E]">
            <Store className="h-5 w-5 text-[#904D00] shrink-0" />
            <span>
              {t.title} ({farm.crop_names[lang]})
            </span>
          </h3>
          <p className="mt-0.5 text-xs text-[#4C444D]">{t.subtitle}</p>
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold text-[#4C444D] shrink-0">
          <span>{t.lotSize}</span>
          <input
            type="number"
            min={1}
            max={5000}
            value={quantityQtl}
            onChange={(e) => setQuantityQtl(e.target.value)}
            className="min-h-[48px] w-28 rounded-xl border border-[#CFC3CE] bg-[#FAF1F7] px-3 text-sm font-mono font-bold tabular-nums text-[#1E1A1E] focus:border-[#260337] focus:bg-white focus:outline-none"
          />
        </label>
      </section>

      {loading && (
        <div className="rounded-2xl border border-[#CFC3CE] bg-white p-5 flex items-center gap-2 text-sm text-[#4C444D]">
          <Loader2 className="h-4 w-4 animate-spin text-[#260337]" />
          {t.loading}
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-[#BA1A1A]/30 bg-[#FFDAD6] px-4 py-3 text-xs font-medium text-[#93000A]">
          {error}
        </div>
      )}

      {!loading && data && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Deep Aubergine Hero Sell-or-Store Card */}
            <article className="rounded-2xl bg-[#260337] text-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${adviceBadgeStyle(
                    data.sell_or_store.recommendation
                  )}`}
                >
                  <TrendingUp className="h-3.5 w-3.5" />
                  {data.sell_or_store.recommendation.replace("_", " ")}
                </span>
                <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-mono tabular-nums text-white">
                  {data.sell_or_store.expected_price_change_pct >= 0 ? "+" : ""}
                  {data.sell_or_store.expected_price_change_pct}% · {t.peak} {data.sell_or_store.peak_month_label}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-white/75">
                  {t.advisorTitle}
                </div>
                <p className="text-sm sm:text-base text-white/95 leading-relaxed">
                  {data.sell_or_store.rationale}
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
                    {t.peak} ({data.sell_or_store.peak_month_label})
                  </div>
                  <div className="mt-0.5 text-sm font-mono font-bold tabular-nums text-[#DCFCE7]">
                    ₹{data.sell_or_store.peak_month_avg_inr.toLocaleString("en-IN")}
                  </div>
                </div>
              </div>

              <footer className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleListen}
                  className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-full bg-white text-[#260337] text-sm font-semibold hover:bg-[#FAF1F7] active:scale-95 transition-transform"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>{speaking ? t.speaking : t.listen}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTrustOpen(true);
                    trustRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }}
                  className="inline-flex items-center justify-center min-h-[48px] px-5 rounded-full border border-white/30 text-white text-sm font-semibold hover:bg-white/10 active:scale-95 transition-transform"
                >
                  {t.whyThis}
                </button>
              </footer>
            </article>

            {/* Best Mandi Highlight + divide-y Nearby Mandis */}
            <div className="space-y-4">
              <article className="rounded-2xl border border-[#CFC3CE] bg-white p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#14532D] bg-[#DCFCE7] px-2.5 py-1 rounded-full">
                      <Award className="h-3.5 w-3.5" />
                      {t.bestNetMandi}
                    </span>
                    {data.firecrawl_live && (
                      <span className="rounded-full bg-[#FFDCC3] text-[#4D2600] px-2.5 py-0.5 text-[11px] font-semibold">
                        Live Firecrawl
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-[#4C444D]">
                    {data.best_mandi.distance_km} {t.kmAway}
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-lg font-bold text-[#1E1A1E]">{data.best_mandi.name}</h4>
                  <div className="text-sm font-mono font-bold tabular-nums text-[#904D00]">
                    {t.estNetRevenue} ({data.quantity_qtl} qtl): ₹
                    {data.best_mandi.est_net_revenue_inr.toLocaleString("en-IN")}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-[#FAF1F7] border border-[#CFC3CE] p-2.5">
                    <div className="text-[11px] text-[#4C444D]">{t.modal}</div>
                    <div className="mt-0.5 text-sm font-mono font-bold tabular-nums text-[#1E1A1E]">
                      ₹{data.best_mandi.modal_price_per_qtl_inr.toLocaleString("en-IN")}/qtl
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FAF1F7] border border-[#CFC3CE] p-2.5">
                    <div className="text-[11px] text-[#4C444D]">{t.transport}</div>
                    <div className="mt-0.5 text-sm font-mono font-bold tabular-nums text-[#BA1A1A]">
                      -₹{data.best_mandi.transport_cost_per_qtl_inr.toLocaleString("en-IN")}/qtl
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#DCFCE7] border border-[#15803D]/25 p-2.5">
                    <div className="text-[11px] text-[#14532D]">{t.netPrice}</div>
                    <div className="mt-0.5 text-sm font-mono font-bold tabular-nums text-[#14532D]">
                      ₹{data.best_mandi.net_price_per_qtl_inr.toLocaleString("en-IN")}/qtl
                    </div>
                  </div>
                </div>
              </article>

              {/* Nearby Mandis divide-y Checklist */}
              <section className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <h4 className="text-sm font-bold text-[#1E1A1E]">{t.nearbyMandis}</h4>
                  <span className="rounded-full bg-[#F4ECF1] px-2.5 py-0.5 text-xs font-mono tabular-nums text-[#4C444D]">
                    {data.mandis.length} {t.mandisCount}
                  </span>
                </div>

                <div className="rounded-2xl border border-[#CFC3CE] bg-white divide-y divide-[#CFC3CE] overflow-hidden">
                  {data.mandis.map((m) => {
                    const isBest = m.name === data.best_mandi.name;
                    return (
                      <div key={m.name} className="p-4 flex items-center justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm text-[#1E1A1E]">{m.name}</span>
                            {isBest && (
                              <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold text-[#14532D]">
                                {t.bestNetBadge}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#4C444D] capitalize">
                            {m.district} ·{" "}
                            <span className="font-mono tabular-nums">
                              {m.distance_km} km · {t.transport} -₹{m.transport_cost_per_qtl_inr}/qtl
                            </span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-base font-mono font-bold tabular-nums text-[#1E1A1E]">
                            ₹{m.net_price_per_qtl_inr.toLocaleString("en-IN")}/qtl
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[#4C444D]">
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
          <section className="rounded-2xl border border-[#CFC3CE] bg-white p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-[#1E1A1E]">{t.seasonalAvg}</h4>
              <div className="flex items-center gap-3 text-[11px] font-medium text-[#4C444D]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#260337]" />
                  {t.peak}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#904D00]" />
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
                      <span className="text-[10px] font-mono tabular-nums text-[#4C444D]">
                        {(m.avg_modal_price_inr / 1000).toFixed(1)}k
                      </span>
                      <div className="h-20 w-full flex items-end justify-center">
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full rounded-t-md transition-all ${
                            isPeak ? "bg-[#260337]" : isCurrent ? "bg-[#904D00]" : "bg-[#E8E0E6]"
                          }`}
                        />
                      </div>
                      <span className="text-[11px] font-mono font-medium text-[#4C444D]">
                        {m.month_label}
                      </span>
                    </div>
                  );
                });
              })()}
            </div>
          </section>

          <div ref={trustRef} className="rounded-2xl border border-[#CFC3CE] bg-white px-4 py-3">
            <TrustPanel trust={data.trust} lang={lang} open={trustOpen} onOpenChange={setTrustOpen} />
          </div>
        </>
      )}
    </div>
  );
}
