"use client";

import { useEffect, useState } from "react";
import { CalendarClock, ExternalLink, Landmark, Loader2 } from "lucide-react";
import type { FarmContextResponse, Lang, SchemesResponse } from "@/lib/types";
import { fetchWithRetry, readOfflineCache, writeOfflineCache } from "@/lib/network";
import { TrustPanel } from "./TrustPanel";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const LABELS: Record<Lang, Record<string, string>> = {
  en: {
    title: "Government Schemes & Subsidies",
    filteredFor: "Filtered for",
    allSchemesDesc: "Showing all Maharashtra & Central schemes",
    showAll: "Show All Schemes",
    filterMine: "Filter by My Farm",
    loading: "Loading eligible schemes...",
    deadline: "Deadline:",
    openRolling: "Open / Rolling",
    officialPortal: "Official Portal",
  },
  mr: {
    title: "शासकीय योजना व अनुदान",
    filteredFor: "निवडलेले शेत:",
    allSchemesDesc: "महाराष्ट्र व केंद्र शासनाच्या सर्व योजना",
    showAll: "सर्व योजना पहा",
    filterMine: "माझ्या शेतानुसार फिल्टर करा",
    loading: "पात्र योजना लोड होत आहेत...",
    deadline: "अंतिम तारीख:",
    openRolling: "सुरू / नियमित",
    officialPortal: "अधिकृत पोर्टल",
  },
  hi: {
    title: "सरकारी योजनाएं व सब्सिडी",
    filteredFor: "चयनित खेत:",
    allSchemesDesc: "महाराष्ट्र व केंद्र सरकार की सभी योजनाएं",
    showAll: "सभी योजनाएं देखें",
    filterMine: "मेरे खेत के अनुसार फ़िल्टर करें",
    loading: "पात्र योजनाएं लोड हो रही हैं...",
    deadline: "अंतिम तिथि:",
    openRolling: "खुला / नियमित",
    officialPortal: "आधिकारिक पोर्टल",
  },
};

interface Props {
  lang: Lang;
  farm: FarmContextResponse;
}

export function SchemesPanel({ lang, farm }: Props) {
  const t = LABELS[lang];
  const [filterByFarm, setFilterByFarm] = useState(true);
  const [data, setData] = useState<SchemesResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const cacheKey = `kw2_schemes_${farm.location.district}_${farm.crop_id}_${filterByFarm}`;
    const fetchSchemes = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (filterByFarm) {
          params.set("district", farm.location.district);
          params.set("crop_id", farm.crop_id);
        }
        const query = params.toString();
        const res = await fetchWithRetry(`${API_BASE}/api/v1/schemes${query ? `?${query}` : ""}`, {
          signal: controller.signal,
        });
        const json: SchemesResponse = await res.json();
        setData(json);
        writeOfflineCache(cacheKey, json);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          const cached = readOfflineCache<SchemesResponse>(cacheKey);
          if (cached) {
            setData(cached);
          } else {
            setError(err instanceof Error ? err.message : "Could not load schemes.");
          }
        }
      } finally {
        setLoading(false);
      }
    };
    fetchSchemes();
    return () => controller.abort();
  }, [farm.location.district, farm.crop_id, filterByFarm]);

  return (
    <div className="space-y-5">
      {/* Deep Aubergine Summary Header */}
      <section className="rounded-2xl bg-[#260337] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
              <Landmark className="h-3.5 w-3.5" />
              {t.title}
            </span>
            {data && (
              <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-mono font-bold tabular-nums text-[#14532D]">
                {data.schemes.length}
              </span>
            )}
          </div>
          <p className="text-sm text-white/90">
            {filterByFarm
              ? `${t.filteredFor} ${farm.location.district_names[lang]} · ${farm.crop_names[lang]}`
              : t.allSchemesDesc}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFilterByFarm((v) => !v)}
          className="self-start sm:self-center inline-flex items-center justify-center min-h-[48px] px-5 rounded-full bg-white text-[#260337] text-xs sm:text-sm font-semibold hover:bg-[#FAF1F7] active:scale-95 transition-transform shrink-0"
        >
          {filterByFarm ? t.showAll : t.filterMine}
        </button>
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
          <div className="rounded-2xl border border-[#CFC3CE] bg-white divide-y divide-[#CFC3CE] overflow-hidden">
            {data.schemes.map((scheme) => {
              const localizedSummary =
                lang === "mr" ? scheme.summary_mr : lang === "hi" ? scheme.summary_hi : scheme.summary_en;
              return (
                <article key={scheme.id} className="p-4 sm:p-5 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="font-bold text-base text-[#1E1A1E] leading-snug">{scheme.name}</h4>
                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide ${
                        scheme.level === "central"
                          ? "bg-[#FAF1F7] text-[#260337] border border-[#CFC3CE]"
                          : "bg-[#FFDCC3] text-[#4D2600]"
                      }`}
                    >
                      {scheme.level}
                    </span>
                  </div>

                  <div className="text-sm font-semibold text-[#904D00]">{scheme.benefit_summary}</div>
                  <p className="text-xs sm:text-sm text-[#4C444D] leading-relaxed">{localizedSummary}</p>

                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-mono tabular-nums font-medium ${
                        scheme.deadline
                          ? "bg-[#FEF3C7] text-[#78350F]"
                          : "bg-[#DCFCE7] text-[#14532D]"
                      }`}
                    >
                      <CalendarClock className="h-3.5 w-3.5" />
                      {scheme.deadline ? `${t.deadline} ${scheme.deadline}` : t.openRolling}
                    </span>

                    <a
                      href={scheme.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 rounded-full border border-[#CFC3CE] bg-[#FAF1F7] text-xs font-semibold text-[#260337] hover:bg-[#F4ECF1] transition-colors"
                    >
                      {t.officialPortal}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="rounded-2xl border border-[#CFC3CE] bg-white px-4 py-3">
            <TrustPanel trust={data.trust} lang={lang} />
          </div>
        </>
      )}
    </div>
  );
}
