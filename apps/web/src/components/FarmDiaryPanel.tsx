"use client";

import { useEffect, useState } from "react";
import { BookOpen, Calculator, Loader2, Plus, Trash2 } from "lucide-react";
import type {
  DiaryCategory,
  DiaryEntryInput,
  DiaryEstimateResponse,
  FarmContextResponse,
  Lang,
} from "@/lib/types";
import { TrustPanel } from "./TrustPanel";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const DIARY_CATEGORIES: { id: DiaryCategory; labels: Record<Lang, string> }[] = [
  { id: "seed", labels: { en: "Seed", mr: "बियाणे", hi: "बीज" } },
  { id: "fertilizer", labels: { en: "Fertilizer", mr: "खते", hi: "खाद" } },
  { id: "pesticide", labels: { en: "Pesticide", mr: "कीटकनाशक", hi: "कीटनाशक" } },
  { id: "labor", labels: { en: "Labor", mr: "मजुरी", hi: "मजदूरी" } },
  { id: "irrigation", labels: { en: "Irrigation", mr: "सिंचन", hi: "सिंचाई" } },
  { id: "harvest", labels: { en: "Harvest / Sale", mr: "कापणी / विक्री", hi: "कटाई / बिक्री" } },
];

const LABELS: Record<Lang, Record<string, string>> = {
  en: {
    diaryTitle: "Farm Diary",
    offlineSaved: "Offline Saved",
    diarySubtitle: "Logs are saved automatically on your device even without internet.",
    date: "Date",
    category: "Category",
    itemActivity: "Item / Activity",
    itemPlaceholder: "e.g. DAP 50kg bag, Weeding labor, Drip repair",
    costInr: "Cost (₹)",
    revenueInr: "Sale Revenue (₹)",
    addEntry: "Add Diary Entry",
    estimatorTitle: "Profit / Acre Estimator",
    acres: "Acres",
    estimatorSubtitle: "Optional: enter expected yield & mandi price to project net profit.",
    expectedYield: "Expected Yield (qtl)",
    expectedPrice: "Expected Price (₹/qtl)",
    calculateBtn: "Calculate Profit / Acre",
    totalCost: "Total Cost",
    expectedProfitPerAcre: "Expected Profit / Acre",
    savedLogs: "Saved Diary Logs",
    emptyLogs: "No entries logged yet. Add your first seed, fertilizer, or labor cost above.",
  },
  mr: {
    diaryTitle: "शेत नोंदवही",
    offlineSaved: "ऑफलाईन जतन",
    diarySubtitle: "इंटरनेट नसतानाही तुमच्या नोंदी फोनवर आपोआप जतन होतात.",
    date: "तारीख",
    category: "प्रकार",
    itemActivity: "तपशील / काम",
    itemPlaceholder: "उदा. डीएपी ५० किग्रॅ बॅग, खुरपणी मजुरी, ठिबक दुरुस्ती",
    costInr: "खर्च (₹)",
    revenueInr: "विक्री उत्पन्न (₹)",
    addEntry: "नोंद जोडा",
    estimatorTitle: "नफा / एकर अंदाजपत्रक",
    acres: "एकर",
    estimatorSubtitle: "ऐच्छिक: निव्वळ नफा मोजण्यासाठी अंदाजे उत्पादन व मंडी भाव भरा.",
    expectedYield: "अंदाजे उत्पादन (क्विंटल)",
    expectedPrice: "अंदाजे भाव (₹/क्विं.)",
    calculateBtn: "नफा / एकर मोजा",
    totalCost: "एकूण खर्च",
    expectedProfitPerAcre: "अंदाजे नफा / एकर",
    savedLogs: "जतन केलेल्या नोंदी",
    emptyLogs: "अजून कोणतीही नोंद नाही. वरील फॉर्ममधून बियाणे, खत किंवा मजुरी खर्च जोडा.",
  },
  hi: {
    diaryTitle: "खेत डायरी",
    offlineSaved: "ऑफलाइन सुरक्षित",
    diarySubtitle: "इंटरनेट न होने पर भी आपकी प्रविष्टियां डिवाइस पर अपने आप सेव होती हैं।",
    date: "तारीख",
    category: "श्रेणी",
    itemActivity: "विवरण / कार्य",
    itemPlaceholder: "जैसे डीएपी 50 किग्रा बोरी, निराई मजदूरी, ड्रिप मरम्मत",
    costInr: "लागत (₹)",
    revenueInr: "बिक्री आय (₹)",
    addEntry: "डायरी प्रविष्टि जोड़ें",
    estimatorTitle: "लाभ / एकड़ अनुमान",
    acres: "एकड़",
    estimatorSubtitle: "वैकल्पिक: शुद्ध लाभ जानने के लिए अनुमानित उपज और मंडी भाव दर्ज करें।",
    expectedYield: "अनुमानित उपज (क्विंटल)",
    expectedPrice: "अनुमानित भाव (₹/क्विं.)",
    calculateBtn: "लाभ / एकड़ गणना करें",
    totalCost: "कुल लागत",
    expectedProfitPerAcre: "अनुमानित लाभ / एकड़",
    savedLogs: "सेव की गई प्रविष्टियां",
    emptyLogs: "अभी कोई प्रविष्टि नहीं है। ऊपर से बीज, खाद या मजदूरी का खर्च जोड़ें।",
  },
};

interface Props {
  lang: Lang;
  farm: FarmContextResponse;
}

function computeOfflineEstimate(
  farm: FarmContextResponse,
  entries: DiaryEntryInput[],
  expectedYieldQtl: number | null,
  expectedPricePerQtl: number | null
): DiaryEstimateResponse {
  const totalCost = entries.reduce((sum, e) => sum + (Number(e.cost_inr) || 0), 0);
  const recordedRevenue = entries.reduce((sum, e) => sum + (Number(e.revenue_inr) || 0), 0);
  const projectedRevenue =
    expectedYieldQtl !== null && expectedPricePerQtl !== null ? expectedYieldQtl * expectedPricePerQtl : 0;
  const expectedRevenue = Math.max(recordedRevenue, projectedRevenue);
  const expectedProfit = expectedRevenue - totalCost;
  const costByCategory: Record<string, number> = {};
  for (const e of entries) {
    costByCategory[e.category] = (costByCategory[e.category] ?? 0) + (Number(e.cost_inr) || 0);
  }
  const acres = Math.max(farm.area.acres, 0.01);

  return {
    crop_id: farm.crop_id,
    area_acres: farm.area.acres,
    entry_count: entries.length,
    total_cost_inr: Math.round(totalCost * 100) / 100,
    cost_per_acre_inr: Math.round((totalCost / acres) * 100) / 100,
    recorded_revenue_inr: Math.round(recordedRevenue * 100) / 100,
    expected_revenue_inr: Math.round(expectedRevenue * 100) / 100,
    expected_profit_inr: Math.round(expectedProfit * 100) / 100,
    expected_profit_per_acre_inr: Math.round((expectedProfit / acres) * 100) / 100,
    cost_by_category: costByCategory,
    trust: {
      data_used: ["LocalStorage offline farm diary entries", `Area: ${farm.area.acres.toFixed(2)} acres`],
      source: "Offline Browser Calculator (LocalStorage)",
      freshness: new Date().toISOString(),
      confidence: "high",
      note: "Computed locally while offline; syncs with API when online.",
    },
  };
}

export function FarmDiaryPanel({ lang, farm }: Props) {
  const t = LABELS[lang];
  const storageKey = `kw2_diary_${farm.crop_id}_${farm.location.district}`;

  const [entries, setEntries] = useState<DiaryEntryInput[]>([]);
  const [logDate, setLogDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<DiaryCategory>("fertilizer");
  const [itemName, setItemName] = useState("");
  const [costInr, setCostInr] = useState("");
  const [revenueInr, setRevenueInr] = useState("0");
  const [notes, setNotes] = useState("");

  const [expectedYield, setExpectedYield] = useState("");
  const [expectedPrice, setExpectedPrice] = useState("");
  const [estimate, setEstimate] = useState<DiaryEstimateResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setEntries(parsed);
      } else {
        setEntries([]);
      }
    } catch {
      setEntries([]);
    }
  }, [storageKey]);

  const persistEntries = (next: DiaryEntryInput[]) => {
    setEntries(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage quota issues
    }
  };

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;
    const entry: DiaryEntryInput = {
      log_date: logDate,
      category,
      item_name: itemName.trim(),
      cost_inr: Math.max(0, Number(costInr) || 0),
      revenue_inr: Math.max(0, Number(revenueInr) || 0),
      notes: notes.trim() || null,
    };
    persistEntries([entry, ...entries]);
    setItemName("");
    setCostInr("");
    setRevenueInr("0");
    setNotes("");
  };

  const handleDelete = (idx: number) => {
    persistEntries(entries.filter((_, i) => i !== idx));
  };

  const handleEstimate = async () => {
    setLoading(true);
    const yieldVal = expectedYield.trim() ? Number(expectedYield) : null;
    const priceVal = expectedPrice.trim() ? Number(expectedPrice) : null;

    try {
      const res = await fetch(`${API_BASE}/api/v1/diary/estimate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          crop_id: farm.crop_id,
          area_acres: farm.area.acres,
          entries,
          expected_yield_qtl: yieldVal,
          expected_price_per_qtl_inr: priceVal,
        }),
      });
      if (!res.ok) throw new Error("API unavailable");
      const json: DiaryEstimateResponse = await res.json();
      setEstimate(json);
    } catch {
      // Offline deterministic fallback
      setEstimate(computeOfflineEstimate(farm, entries, yieldVal, priceVal));
    } finally {
      setLoading(false);
    }
  };

  const liveTotalCost = entries.reduce((sum, e) => sum + (Number(e.cost_inr) || 0), 0);
  const liveRecordedRevenue = entries.reduce((sum, e) => sum + (Number(e.revenue_inr) || 0), 0);
  const acres = Math.max(farm.area.acres, 0.01);
  const heroCost = estimate ? estimate.total_cost_inr : liveTotalCost;
  const heroProfitPerAcre = estimate
    ? estimate.expected_profit_per_acre_inr
    : Math.round(((liveRecordedRevenue - liveTotalCost) / acres) * 100) / 100;

  return (
    <div className="space-y-5">
      {/* Deep Aubergine Hero Profit / Acre Summary Card */}
      <section className="rounded-2xl bg-[#260337] text-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#14532D]">
            <BookOpen className="h-3.5 w-3.5" />
            {t.offlineSaved}
          </span>
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-mono tabular-nums text-white">
            {farm.crop_names[lang]} · {farm.area.acres.toFixed(2)} {t.acres}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-white/75">
              {t.expectedProfitPerAcre}
            </div>
            <div
              className={`mt-1 text-3xl font-mono font-bold tabular-nums ${
                heroProfitPerAcre >= 0 ? "text-[#DCFCE7]" : "text-[#FFDAD6]"
              }`}
            >
              ₹{heroProfitPerAcre.toLocaleString("en-IN")}/acre
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-white/10 p-3">
              <div className="text-[11px] text-white/75">{t.totalCost}</div>
              <div className="mt-0.5 text-base font-mono font-bold tabular-nums text-white">
                ₹{heroCost.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="rounded-xl bg-white/10 p-3">
              <div className="text-[11px] text-white/75">{t.savedLogs}</div>
              <div className="mt-0.5 text-base font-mono font-bold tabular-nums text-white">
                {entries.length}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Compact Entry Form with 48px inputs */}
        <section className="rounded-2xl border border-[#CFC3CE] bg-white p-5 space-y-4">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-[#1E1A1E]">
              <BookOpen className="h-5 w-5 text-[#904D00]" />
              {t.diaryTitle}
            </h3>
            <p className="mt-0.5 text-xs text-[#4C444D]">{t.diarySubtitle}</p>
          </div>

          <form onSubmit={handleAddEntry} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#4C444D] mb-1">{t.date}</label>
                <input
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-[#CFC3CE] bg-[#FAF1F7] px-3 text-xs font-mono tabular-nums text-[#1E1A1E] focus:border-[#260337] focus:bg-white focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4C444D] mb-1">{t.category}</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as DiaryCategory)}
                  className="min-h-[48px] w-full rounded-xl border border-[#CFC3CE] bg-[#FAF1F7] px-3 text-xs font-semibold text-[#1E1A1E] focus:border-[#260337] focus:bg-white focus:outline-none"
                >
                  {DIARY_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.labels[lang]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4C444D] mb-1">{t.itemActivity}</label>
              <input
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder={t.itemPlaceholder}
                className="min-h-[48px] w-full rounded-xl border border-[#CFC3CE] bg-[#FAF1F7] px-3 text-sm text-[#1E1A1E] focus:border-[#260337] focus:bg-white focus:outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#4C444D] mb-1">{t.costInr}</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={costInr}
                  onChange={(e) => setCostInr(e.target.value)}
                  placeholder="0"
                  className="min-h-[48px] w-full rounded-xl border border-[#CFC3CE] bg-[#FAF1F7] px-3 text-sm font-mono tabular-nums text-[#1E1A1E] focus:border-[#260337] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4C444D] mb-1">{t.revenueInr}</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={revenueInr}
                  onChange={(e) => setRevenueInr(e.target.value)}
                  placeholder="0"
                  className="min-h-[48px] w-full rounded-xl border border-[#CFC3CE] bg-[#FAF1F7] px-3 text-sm font-mono tabular-nums text-[#1E1A1E] focus:border-[#260337] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] rounded-full bg-[#260337] px-6 text-sm font-semibold text-white hover:bg-[#3D1A4D] active:scale-95 transition-transform"
            >
              <Plus className="h-4 w-4" />
              {t.addEntry}
            </button>
          </form>
        </section>

        {/* Profit / Acre Estimator */}
        <section className="rounded-2xl border border-[#CFC3CE] bg-white p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold text-[#1E1A1E]">
                <Calculator className="h-5 w-5 text-[#904D00]" />
                {t.estimatorTitle}
              </h3>
              <p className="mt-0.5 text-xs text-[#4C444D]">{t.estimatorSubtitle}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#4C444D] mb-1">{t.expectedYield}</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={expectedYield}
                  onChange={(e) => setExpectedYield(e.target.value)}
                  placeholder="e.g. 25"
                  className="min-h-[48px] w-full rounded-xl border border-[#CFC3CE] bg-[#FAF1F7] px-3 text-sm font-mono tabular-nums text-[#1E1A1E] focus:border-[#260337] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4C444D] mb-1">{t.expectedPrice}</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={expectedPrice}
                  onChange={(e) => setExpectedPrice(e.target.value)}
                  placeholder="e.g. 7200"
                  className="min-h-[48px] w-full rounded-xl border border-[#CFC3CE] bg-[#FAF1F7] px-3 text-sm font-mono tabular-nums text-[#1E1A1E] focus:border-[#260337] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleEstimate}
              disabled={loading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] rounded-full border border-[#904D00] bg-[#FFDCC3]/40 px-6 text-sm font-bold text-[#4D2600] hover:bg-[#FFDCC3] active:scale-95 transition-transform"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Calculator className="h-4 w-4" />}
              {t.calculateBtn}
            </button>

            {estimate && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-[#FAF1F7] border border-[#CFC3CE] p-3">
                  <div className="text-[11px] text-[#4C444D]">{t.totalCost}</div>
                  <div className="mt-0.5 text-base font-mono font-bold tabular-nums text-[#1E1A1E]">
                    ₹{estimate.total_cost_inr.toLocaleString("en-IN")}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[#4C444D]">
                    ₹{estimate.cost_per_acre_inr.toLocaleString("en-IN")}/acre
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF1F7] border border-[#CFC3CE] p-3">
                  <div className="text-[11px] text-[#4C444D]">{t.expectedProfitPerAcre}</div>
                  <div
                    className={`mt-0.5 text-base font-mono font-bold tabular-nums ${
                      estimate.expected_profit_per_acre_inr >= 0 ? "text-[#15803D]" : "text-[#BA1A1A]"
                    }`}
                  >
                    ₹{estimate.expected_profit_per_acre_inr.toLocaleString("en-IN")}/acre
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[#4C444D]">
                    Total: ₹{estimate.expected_profit_inr.toLocaleString("en-IN")}
                  </div>
                </div>
              </div>
            )}
          </div>

          {estimate && <TrustPanel trust={estimate.trust} lang={lang} />}
        </section>
      </div>

      {/* Saved Entries divide-y List */}
      <section className="rounded-2xl border border-[#CFC3CE] bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#CFC3CE] bg-[#FAF1F7] flex items-center justify-between">
          <h4 className="text-sm font-bold text-[#1E1A1E]">{t.savedLogs}</h4>
          <span className="rounded-full bg-white border border-[#CFC3CE] px-2.5 py-0.5 text-xs font-mono tabular-nums text-[#4C444D]">
            {entries.length}
          </span>
        </div>

        {entries.length === 0 ? (
          <p className="p-5 text-xs text-[#4C444D]">{t.emptyLogs}</p>
        ) : (
          <div className="divide-y divide-[#CFC3CE]">
            {entries.map((entry, idx) => (
              <div key={`${entry.log_date}-${entry.item_name}-${idx}`} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-[#1E1A1E]">{entry.item_name}</span>
                    <span className="rounded-full bg-[#FAF1F7] border border-[#CFC3CE] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#260337]">
                      {entry.category}
                    </span>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[#4C444D]">{entry.log_date}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right font-mono tabular-nums text-sm">
                    {entry.cost_inr > 0 && (
                      <div className="font-bold text-[#BA1A1A]">-₹{entry.cost_inr.toLocaleString("en-IN")}</div>
                    )}
                    {entry.revenue_inr > 0 && (
                      <div className="font-bold text-[#15803D]">+₹{entry.revenue_inr.toLocaleString("en-IN")}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(idx)}
                    aria-label="Delete diary entry"
                    className="inline-flex items-center justify-center min-w-[48px] min-h-[48px] rounded-full text-[#4C444D] hover:bg-[#FFDAD6] hover:text-[#93000A] transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
