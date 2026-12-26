"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  CloudRain,
  Lightbulb,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { formatSignedInr } from "@/lib/i18n";
import { readOfflineCache } from "@/lib/network";
import type {
  DiaryCategory,
  DiaryEntryInput,
  DiaryEstimateResponse,
  FarmContextResponse,
  Lang,
  MandiAdvisorResponse,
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
    insightsTitle: "Personalized Farm Insights",
    insightsSubtitle: "Live tips from your diary expenses, weather, and today's mandi rate.",
    saveSeason: "Save Current Season",
    pastSeasons: "Past Seasons",
    seasonSaved: "Season snapshot saved!",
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
    insightsTitle: "वैयक्तिक शेती सल्ला",
    insightsSubtitle: "तुमचा खर्च, हवामान आणि आजच्या बाजारभावावरून तयार केलेले सल्ले.",
    saveSeason: "चालू हंगाम जतन करा",
    pastSeasons: "मागील हंगाम",
    seasonSaved: "हंगाम नोंद जतन झाली!",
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
    insightsTitle: "व्यक्तिगत खेती सलाह",
    insightsSubtitle: "आपके खर्च, मौसम और आज के मंडी भाव पर आधारित सुझाव।",
    saveSeason: "चालू सीज़न सेव करें",
    pastSeasons: "पिछले सीज़न",
    seasonSaved: "सीज़न रिकॉर्ड सेव हो गया!",
  },
};

interface Props {
  lang: Lang;
  farm: FarmContextResponse;
}

type InsightTone = "good" | "warn" | "risk";

interface FarmInsight {
  id: string;
  tone: InsightTone;
  title: string;
  detail: string;
  icon: "profit" | "cost" | "gap" | "weather";
}

interface SeasonSnapshot {
  saved_at: string;
  crop_id: string;
  area_acres: number;
  entry_count: number;
  total_cost_inr: number;
  revenue_inr: number;
  profit_per_acre_inr: number;
}

function buildFarmInsights(
  lang: Lang,
  farm: FarmContextResponse,
  entries: DiaryEntryInput[],
  expectedYieldQtl: number | null,
  liveMandi: MandiAdvisorResponse | null
): FarmInsight[] {
  const insights: FarmInsight[] = [];
  const totalCost = entries.reduce((sum, e) => sum + (Number(e.cost_inr) || 0), 0);
  const totalRevenue = entries.reduce((sum, e) => sum + (Number(e.revenue_inr) || 0), 0);
  const acres = Math.max(farm.area.acres, 0.01);
  const costPerAcre = Math.round(totalCost / acres);

  const bestMandi =
    liveMandi?.best_modal_mandi ??
    liveMandi?.best_mandi ??
    null;
  const bestPrice = bestMandi?.modal_price_per_qtl_inr ?? null;
  const bestMandiName = bestMandi?.name ?? "";

  // 1. Weather x Activity guidance
  const rain = farm.weather.rain_next_72h_mm ?? 0;
  if (!farm.weather.spray_window_ok || rain >= 10) {
    insights.push({
      id: "weather-risk",
      tone: "risk",
      icon: "weather",
      title:
        lang === "mr"
          ? "फवारणी व खत देणे टाळा"
          : lang === "hi"
          ? "छिड़काव और खाद से बचें"
          : "Hold spraying & top-dressing",
      detail:
        lang === "mr"
          ? `पुढील ७२ तासांत ${rain.toFixed(1)} मिमी पावसाचा अंदाज आहे किंवा हवामान फवारणीसाठी अनुकूल नाही.`
          : lang === "hi"
          ? `अगले 72 घंटों में ${rain.toFixed(1)} मिमी बारिश का अनुमान है या मौसम छिड़काव के अनुकूल नहीं है।`
          : `Rain (${rain.toFixed(1)} mm in 72h) or wind makes spraying risky right now.`,
    });
  } else {
    insights.push({
      id: "weather-ok",
      tone: "good",
      icon: "weather",
      title:
        lang === "mr"
          ? "फवारणीसाठी चांगले हवामान"
          : lang === "hi"
          ? "छिड़काव के लिए अनुकूल मौसम"
          : "Good spray window today",
      detail:
        lang === "mr"
          ? `पुढील ७२ तासांत पावसाची शक्यता कमी (${rain.toFixed(1)} मिमी). नियोजित फवारणी सुरक्षितपणे करू शकता.`
          : lang === "hi"
          ? `अगले 72 घंटों में बारिश कम (${rain.toFixed(1)} मिमी) है। नियोजित छिड़काव सुरक्षित है।`
          : `Low rain forecast (${rain.toFixed(1)} mm in 72h). Scheduled spraying is safe.`,
    });
  }

  if (entries.length === 0) {
    insights.push({
      id: "empty-diary",
      tone: "warn",
      icon: "gap",
      title:
        lang === "mr"
          ? "तुमचा पहिला खर्च नोंदवा"
          : lang === "hi"
          ? "अपना पहला खर्च दर्ज करें"
          : "Log your first expense to unlock cost advice",
      detail:
        lang === "mr"
          ? "बियाणे, खत किंवा मजुरीचा खर्च जोडल्यावर आम्ही नफा-तोटा व खर्चाचे सल्ले देऊ."
          : lang === "hi"
          ? "बीज, खाद या मजदूरी का खर्च जोड़ने पर हम आपको लाभ और बचत के सुझाव देंगे।"
          : "Once you add seed, fertilizer, or labor entries, we will calculate break-even and cost tips.",
    });
    return insights;
  }

  // 2. Break-even / profit check vs today's live mandi rate
  if (totalCost > 0 && expectedYieldQtl && expectedYieldQtl > 0 && bestPrice) {
    const breakEven = Math.round(totalCost / expectedYieldQtl);
    const diff = Math.round(bestPrice - breakEven);
    insights.push({
      id: "breakeven",
      tone: diff >= 0 ? "good" : "risk",
      icon: "profit",
      title:
        diff >= 0
          ? lang === "mr"
            ? `नफ्याचा अंदाज (+₹${diff.toLocaleString("en-IN")}/क्विं.)`
            : lang === "hi"
            ? `लाभ का संकेत (+₹${diff.toLocaleString("en-IN")}/क्विं.)`
            : `On track for profit (+₹${diff.toLocaleString("en-IN")}/qtl margin)`
          : lang === "mr"
          ? `खर्च भरून निघण्यास ₹${Math.abs(diff).toLocaleString("en-IN")}/क्विं. कमी`
          : lang === "hi"
          ? `लागत निकालने के लिए ₹${Math.abs(diff).toLocaleString("en-IN")}/क्विं. कम`
          : `Below break-even by ₹${Math.abs(diff).toLocaleString("en-IN")}/qtl`,
      detail:
        lang === "mr"
          ? `ब्रेक-इव्हन: ₹${breakEven.toLocaleString("en-IN")}/क्विं. | आजचा सर्वोत्तम भाव (${bestMandiName}): ₹${bestPrice.toLocaleString("en-IN")}/क्विं.`
          : lang === "hi"
          ? `ब्रेक-ईवन: ₹${breakEven.toLocaleString("en-IN")}/क्विं. | आज का सर्वश्रेष्ठ भाव (${bestMandiName}): ₹${bestPrice.toLocaleString("en-IN")}/क्विं.`
          : `Break-even: ₹${breakEven.toLocaleString("en-IN")}/qtl vs today's best (${bestMandiName}): ₹${bestPrice.toLocaleString("en-IN")}/qtl.`,
    });
  } else if (totalRevenue > 0) {
    const net = Math.round(totalRevenue - totalCost);
    insights.push({
      id: "recorded-net",
      tone: net >= 0 ? "good" : "warn",
      icon: "profit",
      title:
        net >= 0
          ? lang === "mr"
            ? `आतापर्यंत निव्वळ नफा: ₹${net.toLocaleString("en-IN")}`
            : lang === "hi"
            ? `अब तक शुद्ध लाभ: ₹${net.toLocaleString("en-IN")}`
            : `Net positive so far: ${formatSignedInr(net)}`
          : lang === "mr"
          ? `खर्च वसुलीसाठी ₹${Math.abs(net).toLocaleString("en-IN")} बाकी`
          : lang === "hi"
          ? `लागत वसूली के लिए ₹${Math.abs(net).toLocaleString("en-IN")} बाकी`
          : `₹${Math.abs(net).toLocaleString("en-IN")} more revenue needed to cover costs`,
      detail:
        lang === "mr"
          ? `नोंदवलेला खर्च ₹${totalCost.toLocaleString("en-IN")} आणि विक्री उत्पन्न ₹${totalRevenue.toLocaleString("en-IN")}.`
          : lang === "hi"
          ? `दर्ज खर्च ₹${totalCost.toLocaleString("en-IN")} और बिक्री आय ₹${totalRevenue.toLocaleString("en-IN")}.`
          : `Recorded cost ₹${totalCost.toLocaleString("en-IN")} vs sale revenue ₹${totalRevenue.toLocaleString("en-IN")}.`,
    });
  } else if (totalCost > 0 && bestPrice) {
    insights.push({
      id: "cost-vs-mandi",
      tone: "good",
      icon: "profit",
      title:
        lang === "mr"
          ? `आजचा सर्वोत्तम भाव: ₹${bestPrice.toLocaleString("en-IN")}/क्विं.`
          : lang === "hi"
          ? `आज का सर्वश्रेष्ठ भाव: ₹${bestPrice.toLocaleString("en-IN")}/क्विं.`
          : `Today's best rate: ₹${bestPrice.toLocaleString("en-IN")}/qtl`,
      detail:
        lang === "mr"
          ? `तुमचा खर्च ₹${costPerAcre.toLocaleString("en-IN")}/एकर (${bestMandiName}). अचूक ब्रेक-इव्हनसाठी अंदाजे उत्पादन (क्विं.) भरा.`
          : lang === "hi"
          ? `आपकी लागत ₹${costPerAcre.toLocaleString("en-IN")}/एकड़ (${bestMandiName})। सटीक ब्रेक-ईवन के लिए अनुमानित उपज भरें।`
          : `Current spend is ₹${costPerAcre.toLocaleString("en-IN")}/acre (${bestMandiName}). Enter expected yield below for exact break-even.`,
    });
  }

  // 3. High-cost category alert (>= 40% of total spend)
  if (totalCost > 0) {
    const byCat: Record<string, number> = {};
    for (const e of entries) {
      byCat[e.category] = (byCat[e.category] ?? 0) + (Number(e.cost_inr) || 0);
    }
    const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
    if (top) {
      const [catId, amount] = top;
      const pct = Math.round((amount / totalCost) * 100);
      if (pct >= 40) {
        const catLabel =
          DIARY_CATEGORIES.find((c) => c.id === catId)?.labels[lang] ?? catId;
        const canCompareInputs = catId === "fertilizer" || catId === "pesticide";
        insights.push({
          id: "cost-hotspot",
          tone: "warn",
          icon: "cost",
          title:
            lang === "mr"
              ? `${catLabel} खर्च एकूण खर्चाच्या ${pct}% आहे`
              : lang === "hi"
              ? `${catLabel} खर्च कुल लागत का ${pct}% है`
              : `${catLabel} is ${pct}% of your total spend`,
          detail:
            lang === "mr"
              ? `आतापर्यंत ₹${Math.round(amount).toLocaleString("en-IN")} खर्च.${canCompareInputs ? " बचतीसाठी 'निविष्ठा व खत' टॅबमध्ये दर तपासा." : ""}`
              : lang === "hi"
              ? `अब तक ₹${Math.round(amount).toLocaleString("en-IN")} खर्च।${canCompareInputs ? " बचत के लिए 'खाद व इनपुट' टैब में दाम तुलना करें।" : ""}`
              : `₹${Math.round(amount).toLocaleString("en-IN")} spent so far.${canCompareInputs ? " Check the Inputs & NPK tab to compare lower dealer prices." : ""}`,
        });
      }
    }
  }

  // 4. Activity gap reminder (>= 14 days since latest diary log)
  const latestTime = Math.max(
    ...entries
      .map((e) => Date.parse(e.log_date))
      .filter((ts) => Number.isFinite(ts)),
    0
  );
  if (latestTime > 0) {
    const daysSince = Math.floor((Date.now() - latestTime) / 86400000);
    if (daysSince >= 14) {
      insights.push({
        id: "activity-gap",
        tone: "warn",
        icon: "gap",
        title:
          lang === "mr"
            ? `${daysSince} दिवसांपासून कोणतीही नोंद नाही`
            : lang === "hi"
            ? `${daysSince} दिनों से कोई नई प्रविष्टि नहीं`
            : `No activity logged in ${daysSince} days`,
        detail:
          lang === "mr"
            ? "नफा-तोटा अचूक राहण्यासाठी अलीकडील मजुरी, पाणी किंवा फवारणी खर्च नोंदवा."
            : lang === "hi"
            ? "सही लाभ अनुमान के लिए हालिया मजदूरी, सिंचाई या छिड़काव खर्च दर्ज करें।"
            : "Log any recent irrigation, spray, or labor work so your profit estimate stays accurate.",
      });
    }
  }

  return insights;
}

function computeOfflineEstimate(
  farm: FarmContextResponse,
  entries: DiaryEntryInput[],
  expectedYieldQtl: number | null,
  expectedPricePerQtl: number | null
): DiaryEstimateResponse {
  const totalCost = entries.reduce((sum, e) => sum + (Number(e.cost_inr) || 0), 0);
  const recordedRevenue = entries.reduce((sum, e) => sum + (Number(e.revenue_inr) || 0), 0);
  const expectedRevenue =
    expectedYieldQtl !== null && expectedPricePerQtl !== null
      ? expectedYieldQtl * expectedPricePerQtl
      : recordedRevenue;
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
  const seasonStorageKey = `kw2_seasons_${farm.crop_id}_${farm.location.district}`;
  const mandiCacheKey = `kw2_mandi_cmp_${farm.location.district}_${farm.crop_id}`;

  const [entries, setEntries] = useState<DiaryEntryInput[]>([]);
  const [pastSeasons, setPastSeasons] = useState<SeasonSnapshot[]>([]);
  const [liveMandi, setLiveMandi] = useState<MandiAdvisorResponse | null>(null);
  const [seasonSavedMsg, setSeasonSavedMsg] = useState(false);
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
  const [editingIdx, setEditingIdx] = useState<number | null>(null);

  useEffect(() => {
    const VALID_CATS = new Set<DiaryCategory>(["seed", "fertilizer", "pesticide", "labor", "irrigation", "harvest"]);
    const loadEntries = () => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setEntries(
              parsed.map((item) => {
                const rawCat = String(item?.category ?? "").toLowerCase();
                const rev = Math.max(0, Number(item?.revenue_inr) || 0);
                const category: DiaryCategory = VALID_CATS.has(rawCat as DiaryCategory)
                  ? (rawCat as DiaryCategory)
                  : rawCat === "harvest_sale" || rev > 0
                  ? "harvest"
                  : "labor";
                return { ...item, category };
              })
            );
            return;
          }
        }
        setEntries([]);
      } catch {
        setEntries([]);
      }
    };

    setEstimate(null);
    setEditingIdx(null);
    loadEntries();
    window.addEventListener("kw2_diary_updated", loadEntries);
    return () => window.removeEventListener("kw2_diary_updated", loadEntries);
  }, [storageKey]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(seasonStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setPastSeasons(Array.isArray(parsed) ? parsed : []);
    } catch {
      setPastSeasons([]);
    }
  }, [seasonStorageKey]);

  useEffect(() => {
    const cached = readOfflineCache<MandiAdvisorResponse>(mandiCacheKey);
    if (cached) {
      setLiveMandi(cached);
      return;
    }
    const controller = new AbortController();
    const params = new URLSearchParams({
      crop_id: farm.crop_id,
      district: farm.location.district,
      lat: farm.location.latitude.toString(),
      lon: farm.location.longitude.toString(),
    });
    fetch(`${API_BASE}/api/v1/mandi/advisor?${params.toString()}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: MandiAdvisorResponse | null) => {
        if (json) setLiveMandi(json);
      })
      .catch(() => {
        // Offline fallback: insights still render without live mandi price.
      });
    return () => controller.abort();
  }, [mandiCacheKey, farm.crop_id, farm.location.district, farm.location.latitude, farm.location.longitude]);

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
    if (editingIdx !== null) {
      const updated = entries.map((item, i) => (i === editingIdx ? entry : item));
      persistEntries(updated);
      setEditingIdx(null);
    } else {
      persistEntries([entry, ...entries]);
    }
    setEstimate(null);
    setItemName("");
    setCostInr("");
    setRevenueInr("0");
    setNotes("");
  };

  const handleEdit = (idx: number) => {
    const target = entries[idx];
    if (!target) return;
    setEditingIdx(idx);
    setLogDate(target.log_date);
    setCategory(target.category);
    setItemName(target.item_name);
    setCostInr(target.cost_inr ? String(target.cost_inr) : "");
    setRevenueInr(target.revenue_inr ? String(target.revenue_inr) : "0");
    setNotes(target.notes ?? "");
  };

  const handleDelete = (idx: number) => {
    if (editingIdx === idx) setEditingIdx(null);
    setEstimate(null);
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

  const parsedYield = expectedYield.trim() ? Number(expectedYield) : null;
  const insights = useMemo(
    () =>
      buildFarmInsights(
        lang,
        farm,
        entries,
        parsedYield !== null && Number.isFinite(parsedYield) && parsedYield > 0 ? parsedYield : null,
        liveMandi
      ),
    [lang, farm, entries, parsedYield, liveMandi]
  );

  const handleSaveSeason = () => {
    if (entries.length === 0) return;
    const snap: SeasonSnapshot = {
      saved_at: new Date().toISOString().slice(0, 10),
      crop_id: farm.crop_id,
      area_acres: Math.round(farm.area.acres * 100) / 100,
      entry_count: entries.length,
      total_cost_inr: Math.round(heroCost),
      revenue_inr: Math.round(estimate ? estimate.expected_revenue_inr : liveRecordedRevenue),
      profit_per_acre_inr: Math.round(heroProfitPerAcre),
    };
    const next = [snap, ...pastSeasons].slice(0, 5);
    setPastSeasons(next);
    try {
      localStorage.setItem(seasonStorageKey, JSON.stringify(next));
    } catch {
      // ignore storage quota issues
    }
    setSeasonSavedMsg(true);
    window.setTimeout(() => setSeasonSavedMsg(false), 2500);
  };

  return (
    <div className="space-y-5">
      {/* Deep Aubergine Hero Profit / Acre Summary Card */}
      <section className="rounded-2xl bg-[#556B2F] text-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E2EFE9] px-3 py-1 text-xs font-bold text-[#1E3F31]">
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
                heroProfitPerAcre >= 0 ? "text-[#E2EFE9]" : "text-[#FCE8E0]"
              }`}
            >
              {formatSignedInr(heroProfitPerAcre)}
              {lang === "mr" ? "/एकर" : lang === "hi" ? "/एकड़" : "/acre"}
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

      {/* Personalized Farm Insights */}
      <section className="rounded-2xl border border-[#C9C4B0] bg-white p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-[#1F2414]">
              <Lightbulb className="h-5 w-5 text-[#556B2F]" />
              {t.insightsTitle}
            </h3>
            <p className="mt-0.5 text-xs text-[#495238]">{t.insightsSubtitle}</p>
          </div>
          {entries.length > 0 && (
            <button
              type="button"
              onClick={handleSaveSeason}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C9C4B0] bg-[#F1EDE1] px-3 py-1.5 text-xs font-semibold text-[#1F2414] hover:bg-white active:scale-95 transition"
            >
              <Archive className="h-3.5 w-3.5 text-[#556B2F]" />
              <span>{seasonSavedMsg ? t.seasonSaved : t.saveSeason}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {insights.map((ins) => {
            const boxStyle =
              ins.tone === "good"
                ? "border-[#477A65]/30 bg-[#E2EFE9]/60 text-[#1E3F31]"
                : ins.tone === "risk"
                ? "border-[#C65D36]/30 bg-[#FCE8E0]/80 text-[#6D2812]"
                : "border-[#C9C4B0] bg-[#F1EDE1] text-[#1F2414]";
            const Icon =
              ins.icon === "weather"
                ? CloudRain
                : ins.tone === "good"
                ? CheckCircle2
                : AlertTriangle;
            return (
              <article key={ins.id} className={`rounded-xl border p-3.5 flex items-start gap-3 ${boxStyle}`}>
                <Icon className="h-4 w-4 mt-0.5 shrink-0" />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs sm:text-sm font-bold">{ins.title}</div>
                  <p className="text-xs opacity-90 leading-relaxed">{ins.detail}</p>
                </div>
              </article>
            );
          })}
        </div>

        {pastSeasons.length > 0 && (
          <div className="pt-2 border-t border-[#C9C4B0]/60 space-y-2">
            <div className="text-xs font-bold text-[#495238]">{t.pastSeasons}</div>
            <div className="flex flex-wrap gap-2">
              {pastSeasons.map((s, i) => (
                <div
                  key={`${s.saved_at}-${i}`}
                  className="rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3 py-2 text-[11px] font-mono tabular-nums text-[#1F2414]"
                >
                  <span className="font-bold">{s.saved_at}</span> · ₹{s.total_cost_inr.toLocaleString("en-IN")} cost ·{" "}
                  <span className={s.profit_per_acre_inr >= 0 ? "text-[#1E3F31] font-bold" : "text-[#6D2812] font-bold"}>
                    {formatSignedInr(s.profit_per_acre_inr)}/{lang === "mr" ? "एकर" : lang === "hi" ? "एकड़" : "ac"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Compact Entry Form with 48px inputs */}
        <section className="rounded-2xl border border-[#C9C4B0] bg-white p-5 space-y-4">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-[#1F2414]">
              <BookOpen className="h-5 w-5 text-[#556B2F]" />
              {t.diaryTitle}
            </h3>
            <p className="mt-0.5 text-xs text-[#495238]">{t.diarySubtitle}</p>
          </div>

          <form onSubmit={handleAddEntry} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#495238] mb-1">{t.date}</label>
                <input
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3 text-xs font-mono tabular-nums text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#495238] mb-1">{t.category}</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as DiaryCategory)}
                  className="min-h-[48px] w-full rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3 text-xs font-semibold text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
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
              <label className="block text-xs font-semibold text-[#495238] mb-1">{t.itemActivity}</label>
              <input
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder={t.itemPlaceholder}
                className="min-h-[48px] w-full rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3 text-sm text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#495238] mb-1">{t.costInr}</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={costInr}
                  onChange={(e) => setCostInr(e.target.value)}
                  placeholder="0"
                  className="min-h-[48px] w-full rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3 text-sm font-mono tabular-nums text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#495238] mb-1">{t.revenueInr}</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={revenueInr}
                  onChange={(e) => setRevenueInr(e.target.value)}
                  placeholder="0"
                  className="min-h-[48px] w-full rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3 text-sm font-mono tabular-nums text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] rounded-full bg-[#556B2F] px-6 text-sm font-semibold text-white hover:bg-[#354414] active:scale-95 transition-transform"
            >
              {editingIdx !== null ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {editingIdx !== null
                ? lang === "mr"
                  ? "नोंद अपडेट करा"
                  : lang === "hi"
                  ? "प्रविष्टि अपडेट करें"
                  : "Update Entry"
                : t.addEntry}
            </button>
          </form>
        </section>

        {/* Profit / Acre Estimator */}
        <section className="rounded-2xl border border-[#C9C4B0] bg-white p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold text-[#1F2414]">
                <Calculator className="h-5 w-5 text-[#556B2F]" />
                {t.estimatorTitle}
              </h3>
              <p className="mt-0.5 text-xs text-[#495238]">{t.estimatorSubtitle}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#495238] mb-1">{t.expectedYield}</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={expectedYield}
                  onChange={(e) => setExpectedYield(e.target.value)}
                  placeholder={lang === "mr" ? "उदा. २५" : lang === "hi" ? "उदा. 25" : "e.g. 25"}
                  className="min-h-[48px] w-full rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3 text-sm font-mono tabular-nums text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#495238] mb-1">{t.expectedPrice}</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={expectedPrice}
                  onChange={(e) => setExpectedPrice(e.target.value)}
                  placeholder={lang === "mr" ? "उदा. ७२००" : lang === "hi" ? "उदा. 7200" : "e.g. 7200"}
                  className="min-h-[48px] w-full rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3 text-sm font-mono tabular-nums text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleEstimate}
              disabled={loading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] rounded-full border border-[#556B2F] bg-[#E2EFE9]/40 px-6 text-sm font-bold text-[#1E3F31] hover:bg-[#E2EFE9] active:scale-95 transition-transform"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Calculator className="h-4 w-4" />}
              {t.calculateBtn}
            </button>

            {estimate && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-[#F1EDE1] border border-[#C9C4B0] p-3">
                  <div className="text-[11px] text-[#495238]">{t.totalCost}</div>
                  <div className="mt-0.5 text-base font-mono font-bold tabular-nums text-[#1F2414]">
                    ₹{estimate.total_cost_inr.toLocaleString("en-IN")}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[#495238]">
                    ₹{estimate.cost_per_acre_inr.toLocaleString("en-IN")}{lang === "mr" ? "/एकर" : lang === "hi" ? "/एकड़" : "/acre"}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F1EDE1] border border-[#C9C4B0] p-3">
                  <div className="text-[11px] text-[#495238]">{t.expectedProfitPerAcre}</div>
                  <div
                    className={`mt-0.5 text-base font-mono font-bold tabular-nums ${
                      estimate.expected_profit_per_acre_inr >= 0 ? "text-[#477A65]" : "text-[#C65D36]"
                    }`}
                  >
                    {formatSignedInr(estimate.expected_profit_per_acre_inr)}{lang === "mr" ? "/एकर" : lang === "hi" ? "/एकड़" : "/acre"}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[#495238]">
                    {lang === "mr" ? "एकूण:" : lang === "hi" ? "कुल:" : "Total:"} {formatSignedInr(estimate.expected_profit_inr)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {estimate && <TrustPanel trust={estimate.trust} lang={lang} />}
        </section>
      </div>

      {/* Saved Entries divide-y List */}
      <section className="rounded-2xl border border-[#C9C4B0] bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#C9C4B0] bg-[#F1EDE1] flex items-center justify-between">
          <h4 className="text-sm font-bold text-[#1F2414]">{t.savedLogs}</h4>
          <span className="rounded-full bg-white border border-[#C9C4B0] px-2.5 py-0.5 text-xs font-mono tabular-nums text-[#495238]">
            {entries.length}
          </span>
        </div>

        {entries.length === 0 ? (
          <p className="p-5 text-xs text-[#495238]">{t.emptyLogs}</p>
        ) : (
          <div className="divide-y divide-[#C9C4B0]">
            {entries.map((entry, idx) => (
              <div key={`${entry.log_date}-${entry.item_name}-${idx}`} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-[#1F2414]">{entry.item_name}</span>
                    <span className="rounded-full bg-[#F1EDE1] border border-[#C9C4B0] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#556B2F]">
                      {DIARY_CATEGORIES.find((c) => c.id === entry.category)?.labels[lang] ?? entry.category}
                    </span>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[#495238]">{entry.log_date}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right font-mono tabular-nums text-sm">
                    {entry.cost_inr > 0 && (
                      <div className="font-bold text-[#C65D36]">-₹{entry.cost_inr.toLocaleString("en-IN")}</div>
                    )}
                    {entry.revenue_inr > 0 && (
                      <div className="font-bold text-[#477A65]">+₹{entry.revenue_inr.toLocaleString("en-IN")}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleEdit(idx)}
                    aria-label={lang === "mr" ? "नोंद बदला" : lang === "hi" ? "प्रविष्टि संपादित करें" : "Edit diary entry"}
                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full text-[#495238] hover:bg-[#EAD9B5] hover:text-[#1F2414] transition-colors"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(idx)}
                    aria-label={lang === "mr" ? "नोंद हटवा" : lang === "hi" ? "प्रविष्टि हटाएं" : "Delete diary entry"}
                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full text-[#495238] hover:bg-[#FCE8E0] hover:text-[#6D2812] transition-colors"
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
