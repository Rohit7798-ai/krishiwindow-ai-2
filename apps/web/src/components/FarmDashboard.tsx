"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  Camera,
  Check,
  CloudRain,
  Edit3,
  FlaskConical,
  Grid2x2,
  Landmark,
  LayoutDashboard,
  Leaf,
  ShoppingBag,
  Sprout,
  Store,
  Volume2,
  VolumeX,
  Wind,
} from "lucide-react";
import { localizeWeatherAlert } from "@/lib/i18n";
import type { ChatActionType, CropId, DistrictId, FarmContextResponse, Lang } from "@/lib/types";
import { DiseaseScannerPanel } from "./DiseaseScannerPanel";
import { FarmDiaryPanel } from "./FarmDiaryPanel";
import { InputPricesPanel } from "./InputPricesPanel";
import { MandiAdvisorPanel } from "./MandiAdvisorPanel";
import { SchemesPanel } from "./SchemesPanel";
import { SpeakChatDrawer } from "./SpeakChatDrawer";
import { humanizeTrustSource, TrustPanel } from "./TrustPanel";

type PrimaryTab = "overview" | "disease" | "mandi" | "more";
type MoreSubTab = "inputs" | "diary" | "schemes";

const PRIMARY_TABS: { id: PrimaryTab; labels: Record<Lang, string>; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", labels: { en: "Today", mr: "आज", hi: "आज" }, icon: LayoutDashboard },
  { id: "disease", labels: { en: "Scan", mr: "तपासणी", hi: "स्कैन" }, icon: Camera },
  { id: "mandi", labels: { en: "Mandi", mr: "बाजारभाव", hi: "मंडी" }, icon: Store },
  { id: "more", labels: { en: "More", mr: "अधिक", hi: "अधिक" }, icon: Grid2x2 },
];

const MORE_TABS: { id: MoreSubTab; labels: Record<Lang, string>; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "inputs", labels: { en: "Inputs & NPK", mr: "निविष्ठा व खत", hi: "खाद व इनपुट" }, icon: ShoppingBag },
  { id: "diary", labels: { en: "Farm Diary", mr: "शेती नोंदवही", hi: "खेत डायरी" }, icon: BookOpen },
  { id: "schemes", labels: { en: "Schemes", mr: "योजना", hi: "योजनाएं" }, icon: Landmark },
];

const LABELS: Record<Lang, Record<string, string>> = {
  en: {
    editFarm: "Edit Farm",
    topDecision: "Top decision today",
    priorityWeather: "Priority 1 · Weather Alert",
    priorityStage: "Priority 1 · Stage Action",
    listen: "Listen",
    stopAudio: "Stop",
    whyThis: "Why this?",
    todaysChecklist: "Today's checklist",
    tasks: "tasks",
    verified: "Verified",
    markDone: "Mark task done",
    completedTask: "Completed task",
    dayPrefix: "DAS",
    weatherTitle: "Weather & Risk Alerts",
    sprayOk: "Spray Window OK",
    avoidSpray: "Avoid Spraying",
    noWeatherRisks: "No stage-specific weather risks triggered for the next 72 hours.",
    npkTitle: "Stage-Based NPK",
    nearbyMandis: "Nearby Mandis",
    acres: "Acres",
    perAcre: "kg/acre",
    transportPrefix: "Transport ~",
    transportPerQtl: "/qtl",
    confidenceHigh: "High confidence",
    confidenceMedium: "Medium confidence",
    confidenceLow: "Low confidence",
  },
  mr: {
    editFarm: "शेत बदला",
    topDecision: "आजचा मुख्य निर्णय",
    priorityWeather: "प्राधान्य १ · हवामान इशारा",
    priorityStage: "प्राधान्य १ · पीक अवस्था",
    listen: "ऐका",
    stopAudio: "थांबवा",
    whyThis: "हे का?",
    todaysChecklist: "आजची कामे",
    tasks: "कामे",
    verified: "प्रमाणित",
    markDone: "काम पूर्ण करा",
    completedTask: "काम पूर्ण",
    dayPrefix: "दिवस",
    weatherTitle: "हवामान व धोका इशारे",
    sprayOk: "फवारणीस योग्य",
    avoidSpray: "फवारणी टाळा",
    noWeatherRisks: "पुढील ७२ तासांत पिकाच्या अवस्थेनुसार कोणताही हवामान धोका नाही.",
    npkTitle: "अवस्थेनुसार NPK खत",
    nearbyMandis: "जवळच्या बाजार समित्या",
    acres: "एकर",
    perAcre: "किग्रॅ/एकर",
    transportPrefix: "वाहतूक ~",
    transportPerQtl: "/क्विं.",
    confidenceHigh: "उच्च खात्री",
    confidenceMedium: "मध्यम खात्री",
    confidenceLow: "कमी खात्री",
  },
  hi: {
    editFarm: "खेत बदलें",
    topDecision: "आज का मुख्य निर्णय",
    priorityWeather: "प्राथमिकता 1 · मौसम अलर्ट",
    priorityStage: "प्राथमिकता 1 · फसल अवस्था",
    listen: "सुनें",
    stopAudio: "रोकें",
    whyThis: "यह क्यों?",
    todaysChecklist: "आज की कार्य सूची",
    tasks: "कार्य",
    verified: "प्रमाणित",
    markDone: "कार्य पूरा करें",
    completedTask: "कार्य पूर्ण",
    dayPrefix: "दिन",
    weatherTitle: "मौसम व जोखिम अलर्ट",
    sprayOk: "छिड़काव के लिए ठीक",
    avoidSpray: "छिड़काव टालें",
    noWeatherRisks: "अगले 72 घंटों में फसल अवस्था के अनुसार कोई मौसम जोखिम नहीं है।",
    npkTitle: "अवस्था अनुसार NPK खाद",
    nearbyMandis: "नज़दीकी मंडियां",
    acres: "एकड़",
    perAcre: "किग्रा/एकड़",
    transportPrefix: "परिवहन ~",
    transportPerQtl: "/क्विं.",
    confidenceHigh: "उच्च विश्वास",
    confidenceMedium: "मध्यम विश्वास",
    confidenceLow: "कम विश्वास",
  },
};

const VALID_DIARY_CATEGORIES = new Set([
  "seed",
  "fertilizer",
  "pesticide",
  "labor",
  "irrigation",
  "harvest",
]);

function normalizePlaceName(value: string): string {
  return value
    .toLowerCase()
    .replace(/गांव/g, "गाव")
    .replace(/[()\s.,-]+/g, " ")
    .trim();
}

const TTS_LOCALE: Record<Lang, string> = {
  mr: "mr-IN",
  hi: "hi-IN",
  en: "en-IN",
};

interface Props {
  lang: Lang;
  data: FarmContextResponse;
  onEdit: () => void;
}

export function FarmDashboard({ lang, data, onEdit }: Props) {
  const [activeTab, setActiveTab] = useState<PrimaryTab>("overview");
  const [moreTab, setMoreTab] = useState<MoreSubTab>("inputs");
  const [showAllAlerts, setShowAllAlerts] = useState(false);
  const [checkedTasks, setCheckedTasks] = useState<Record<number, boolean>>({});
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [heroTrustOpen, setHeroTrustOpen] = useState(false);
  const [weatherExpanded, setWeatherExpanded] = useState(false);
  const [mandiOverride, setMandiOverride] = useState<{
    crop_id?: CropId;
    district?: DistrictId;
    quantity_qtl?: number;
  } | null>(null);
  const trustSectionRef = useRef<HTMLDivElement | null>(null);

  const navigateTo = (target: "overview" | "disease" | "inputs" | "mandi" | "diary" | "schemes") => {
    if (target === "inputs" || target === "diary" || target === "schemes") {
      setMoreTab(target);
      setActiveTab("more");
    } else {
      setActiveTab(target);
    }
  };

  const handleVoiceAction = (action: ChatActionType, params: Record<string, unknown>) => {
    if (action === "navigate_tab" && typeof params.tab === "string") {
      const target = params.tab as "overview" | "disease" | "inputs" | "mandi" | "diary" | "schemes";
      navigateTo(target);
    } else if (action === "set_mandi_filter") {
      setMandiOverride({
        crop_id: params.crop_id as CropId | undefined,
        district: params.district as DistrictId | undefined,
        quantity_qtl: typeof params.quantity_qtl === "number" ? params.quantity_qtl : undefined,
      });
      setActiveTab("mandi");
    } else if (action === "toggle_task") {
      const rawIdx = Number(params.task_index);
      const idx = Number.isInteger(rawIdx) && rawIdx >= 0 ? rawIdx : 0;
      setCheckedTasks((prev) => ({ ...prev, [idx]: true }));
      setActiveTab("overview");
    } else if (action === "add_diary_entry") {
      const storageKey = `kw2_diary_${data.crop_id}_${data.location.district}`;
      const rawCategory = String(params.category ?? "").toLowerCase().trim();
      const revenueInr = Math.max(0, Number(params.revenue_inr ?? 0) || 0);
      const safeCategory = VALID_DIARY_CATEGORIES.has(rawCategory)
        ? rawCategory
        : rawCategory === "harvest_sale" || rawCategory === "sale" || revenueInr > 0
        ? "harvest"
        : "labor";
      const voiceNote =
        lang === "mr" ? "आवाजाने नोंदवले" : lang === "hi" ? "आवाज़ से दर्ज" : "Added by voice";
      try {
        const raw = localStorage.getItem(storageKey);
        const existing = raw ? JSON.parse(raw) : [];
        const newEntry = {
          log_date: new Date().toISOString().slice(0, 10),
          category: safeCategory,
          item_name: String(params.item_name ?? (lang === "mr" ? "आवाज नोंद" : lang === "hi" ? "वॉइस प्रविष्टि" : "Voice entry")),
          cost_inr: Math.max(0, Number(params.cost_inr ?? 0) || 0),
          revenue_inr: revenueInr,
          notes: voiceNote,
        };
        localStorage.setItem(storageKey, JSON.stringify([newEntry, ...(Array.isArray(existing) ? existing : [])]));
        window.dispatchEvent(new Event("kw2_diary_updated"));
      } catch {
        // ignore storage errors
      }
      navigateTo("diary");
    } else if (action === "open_farm_edit") {
      onEdit();
    } else if (action === "read_hero") {
      setActiveTab("overview");
      speakText("hero", `${heroTitle}. ${heroMessage}`);
    }
  };

  const { location, area, stage, weather, fertilizer, mandi, disease } = data;
  const t = LABELS[lang];

  const acresSafe = Math.max(fertilizer.area_acres, 0.01);
  const nPerAcre = (fertilizer.nitrogen_kg / acresSafe).toFixed(1);
  const pPerAcre = (fertilizer.phosphorus_kg / acresSafe).toFixed(1);
  const kPerAcre = (fertilizer.potassium_kg / acresSafe).toFixed(1);

  const emergencyAlerts = useMemo(() => {
    const items = weather.alerts.map((a) => {
      const loc = localizeWeatherAlert(a, lang, weather);
      return { ...a, title: loc.title, message: loc.message };
    });
    if (weather.rain_next_72h_mm !== null && weather.rain_next_72h_mm >= 20 && !items.some((a) => a.id === "rain_risk_72h")) {
      items.push({
        id: "disease_humidity_risk",
        severity: "warning",
        title: lang === "mr" ? "रोग प्रादुर्भाव धोका (पाऊस/आर्द्रता)" : lang === "hi" ? "रोग फैलने का खतरा (बारिश/नमी)" : "Disease Outbreak Risk (Rain/Humidity)",
        message:
          lang === "mr"
            ? `${weather.rain_next_72h_mm} mm पावसामुळे बुरशीजन्य रोगांचा धोका वाढू शकतो. पानांची तपासणी करा.`
            : lang === "hi"
            ? `${weather.rain_next_72h_mm} mm बारिश से फफूंद रोग का खतरा बढ़ सकता है। पत्तियों की जांच करें।`
            : `${weather.rain_next_72h_mm} mm rain increases fungal disease risk. Inspect leaves closely.`,
        rule_triggered: `rain_next_72h_mm=${weather.rain_next_72h_mm} >= 20`,
      });
    }
    return items;
  }, [weather.alerts, weather.rain_next_72h_mm, lang]);

  const topAlert = useMemo(() => {
    if (!emergencyAlerts.length) return null;
    const rank = { critical: 3, warning: 2, info: 1 };
    return [...emergencyAlerts].sort((a, b) => rank[b.severity] - rank[a.severity])[0];
  }, [emergencyAlerts]);

  const localizedActions = stage.actions_i18n?.[lang] ?? stage.actions;
  const localizedNote = fertilizer.note_i18n?.[lang] ?? fertilizer.note;
  const localizedDayRange =
    lang === "en"
      ? stage.day_range
      : stage.day_range.replace(/^Day\b/i, t.dayPrefix);

  const heroTitle = topAlert
    ? topAlert.title
    : localizedActions[0] ?? stage.stage_names[lang];
  const heroMessage = topAlert
    ? topAlert.message
    : `${stage.stage_names[lang]} (${localizedDayRange}). ${localizedNote}`;
  const heroTrust = topAlert ? weather.trust : stage.trust;
  const heroConfidenceLabel =
    heroTrust.confidence === "high"
      ? t.confidenceHigh
      : heroTrust.confidence === "medium"
      ? t.confidenceMedium
      : t.confidenceLow;

  const [ttsNotice, setTtsNotice] = useState<string | null>(null);

  const speakText = (key: string, text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setTtsNotice(
        lang === "mr"
          ? "या डिव्हाइसवर आवाज उपलब्ध नाही."
          : lang === "hi"
          ? "इस डिवाइस पर ऑडियो उपलब्ध नहीं है।"
          : "Audio playback is not supported on this device."
      );
      globalThis.setTimeout(() => setTtsNotice(null), 3000);
      return;
    }
    setTtsNotice(null);
    if (speakingKey === key) {
      window.speechSynthesis.cancel();
      setSpeakingKey(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = TTS_LOCALE[lang];
    utterance.onend = () => setSpeakingKey(null);
    utterance.onerror = () => setSpeakingKey(null);
    setSpeakingKey(key);
    window.speechSynthesis.speak(utterance);
  };

  const toggleTask = (idx: number) => {
    setCheckedTasks((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const scrollToTrust = () => {
    setHeroTrustOpen(true);
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        const el = document.getElementById("overview-trust-panel") ?? trustSectionRef.current;
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 60);
    });
  };

  const completedCount = localizedActions.filter((_, idx) => checkedTasks[idx]).length;
  const normalizedVillage = location.village_name ? normalizePlaceName(location.village_name) : "";
  const isDuplicateVillage =
    !normalizedVillage ||
    Object.values(location.taluka_names).some((name) => normalizePlaceName(name).includes(normalizedVillage)) ||
    Object.values(location.district_names).some((name) => normalizePlaceName(name) === normalizedVillage);

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-24 sm:pb-8">
      {/* Compact Plot & Weather Strip */}
      <section
        aria-label="Plot and weather strip"
        className="rounded-2xl border border-[#C9C4B0] bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 font-semibold text-sm text-[#1F2414]">
            <Sprout className="h-4 w-4 text-[#556B2F] shrink-0" />
            <span>
              {data.crop_names[lang]} · {location.taluka_names[lang]}
              {location.village_name && !isDuplicateVillage ? ` (${location.village_name})` : ""}{" "}
              · <span className="font-mono tabular-nums">{area.acres.toFixed(1)} {t.acres}</span>
            </span>
          </span>
          <span className="rounded-full bg-[#F1EDE1] border border-[#C9C4B0] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#556B2F] tabular-nums">
            {stage.days_after_sowing !== null ? `${t.dayPrefix} ${stage.days_after_sowing}` : stage.day_range}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-xs text-[#495238] tabular-nums">
            <CloudRain className="h-3.5 w-3.5 text-[#C65D36]" />
            {weather.rain_next_72h_mm !== null ? `${weather.rain_next_72h_mm}mm` : "—"} ·{" "}
            {weather.current_temp_c !== null ? `${weather.current_temp_c}°C` : "—"}
          </span>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
              weather.spray_window_ok
                ? "bg-[#E2EFE9] text-[#1E3F31]"
                : "bg-[#FCE8E0] text-[#6D2812]"
            }`}
          >
            <Wind className="h-3.5 w-3.5" />
            {weather.spray_window_ok ? t.sprayOk : t.avoidSpray}
          </span>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 min-h-[40px] rounded-full border border-[#C9C4B0] bg-[#F1EDE1] px-3.5 py-1.5 text-xs font-semibold text-[#1F2414] hover:bg-[#EAD9B5] transition-colors"
          >
            <Edit3 className="h-3.5 w-3.5 text-[#556B2F]" />
            {t.editFarm}
          </button>
        </div>
      </section>

      {/* Desktop Top Pill Navigation (hidden on mobile where sticky bottom bar is used) */}
      <nav aria-label="Dashboard sections" className="hidden sm:block">
        <div className="inline-flex gap-1.5 rounded-2xl border border-[#C9C4B0] bg-white p-1.5">
          {PRIMARY_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full min-h-[42px] px-4 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#556B2F] text-white"
                    : "bg-[#F1EDE1] text-[#495238] hover:bg-[#EAD9B5] hover:text-[#1F2414]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.labels[lang]}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {activeTab === "overview" && (
        <div className="space-y-4">
          {ttsNotice && (
            <div className="rounded-xl border border-[#C65D36]/30 bg-[#FCE8E0] px-4 py-2 text-xs font-medium text-[#6D2812]">
              {ttsNotice}
            </div>
          )}
          {/* Emergency Alert Banner (only shown when urgent rule triggers) */}
          {topAlert && (
            <section
              aria-label="Emergency alert"
              className={`rounded-2xl border p-4 space-y-2 ${
                topAlert.severity === "critical"
                  ? "border-[#C65D36] bg-[#FCE8E0] text-[#6D2812]"
                  : "border-[#C65D36] bg-[#FCE8E0] text-[#6D2812]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-bold">{topAlert.title}</div>
                    <p className="text-xs mt-0.5 leading-relaxed">{topAlert.message}</p>
                  </div>
                </div>
                {emergencyAlerts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setShowAllAlerts((v) => !v)}
                    className="shrink-0 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold"
                  >
                    {showAllAlerts ? "−" : `+${emergencyAlerts.length - 1}`}
                  </button>
                )}
              </div>
              {showAllAlerts && emergencyAlerts.length > 1 && (
                <div className="border-t border-current/20 pt-2 space-y-1.5">
                  {emergencyAlerts
                    .filter((a) => a.id !== topAlert.id)
                    .map((a) => (
                      <div key={a.id} className="text-xs">
                        <span className="font-semibold">{a.title}:</span> {a.message}
                      </div>
                    ))}
                </div>
              )}
            </section>
          )}

          {/* Personalization prompt when sowing date is missing */}
          {stage.days_after_sowing === null && (
            <div className="rounded-2xl border border-[#C9C4B0] bg-white px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[#495238]">
                <Calendar className="h-4 w-4 text-[#556B2F] shrink-0" />
                <span>
                  {lang === "mr"
                    ? "अचूक पीक अवस्था व खत वेळापत्रकासाठी लागवड तारीख भरा."
                    : lang === "hi"
                    ? "सटीक फसल अवस्था व खाद समय के लिए बुवाई की तारीख जोड़ें।"
                    : "Add your sowing date for exact stage-by-stage actions."}
                </span>
              </div>
              <button
                type="button"
                onClick={onEdit}
                className="shrink-0 rounded-full bg-[#F1EDE1] border border-[#C9C4B0] px-3 py-1.5 text-xs font-semibold text-[#556B2F] hover:bg-[#EAD9B5]"
              >
                {t.editFarm}
              </button>
            </div>
          )}
          {/* Top Decision Hero Card */}
          <section aria-labelledby="hero-decision-heading" className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-[#495238]">{t.topDecision}</span>
              <span className="font-mono text-xs text-[#495238] tabular-nums">
                {location.district_names[lang]} · KVK {location.kvk.phone}
              </span>
            </div>

            <article className="rounded-3xl bg-[#556B2F] text-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E2EFE9] text-[#1E3F31] px-3 py-1 text-xs font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {topAlert ? t.priorityWeather : t.priorityStage}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E2EFE9] text-[#1E3F31] px-3 py-1 text-xs font-semibold">
                  <Check className="h-3.5 w-3.5" />
                  {heroConfidenceLabel}
                </span>
              </div>

              <div className="space-y-1.5">
                <h2
                  id="hero-decision-heading"
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance"
                >
                  {heroTitle}
                </h2>
                <p className="text-sm sm:text-base text-white/90 leading-relaxed text-pretty">
                  {heroMessage}
                </p>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => speakText("hero", `${heroTitle}. ${heroMessage}`)}
                  className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-full bg-white text-[#556B2F] text-sm font-semibold hover:bg-[#F1EDE1] active:scale-[0.99] transition-transform"
                >
                  {speakingKey === "hero" ? (
                    <>
                      <VolumeX className="h-4 w-4" />
                      <span>{t.stopAudio}</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4" />
                      <span>{t.listen}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={scrollToTrust}
                  className="inline-flex items-center justify-center min-h-[48px] px-5 rounded-full border border-white/30 text-white text-sm font-semibold hover:bg-white/10 active:scale-[0.99] transition-transform"
                >
                  {t.whyThis}
                </button>
              </div>
            </article>
          </section>

          {/* Interactive Today's Checklist */}
          <section aria-labelledby="checklist-heading" className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h2 id="checklist-heading" className="text-lg font-bold text-[#1F2414] flex items-center gap-2">
                <Leaf className="h-4 w-4 text-[#556B2F]" />
                {t.todaysChecklist}
              </h2>
              <span className="rounded-full bg-[#EAD9B5] px-2.5 py-0.5 font-mono text-xs font-medium text-[#495238] tabular-nums">
                {completedCount}/{localizedActions.length} {t.tasks}
              </span>
            </div>

            <div className="rounded-2xl bg-white border border-[#C9C4B0] divide-y divide-[#C9C4B0]">
              {localizedActions.map((act, idx) => {
                const done = !!checkedTasks[idx];
                const taskLabel = act?.trim() || `${t.tasks} #${idx + 1}`;
                return (
                  <div key={idx} className="p-3.5 sm:p-4 flex items-start gap-3">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={done}
                      aria-label={`${done ? t.completedTask : t.markDone}: ${taskLabel}`}
                      onClick={() => toggleTask(idx)}
                      className="min-w-[44px] min-h-[44px] -m-1.5 flex items-center justify-center shrink-0"
                    >
                      <span
                        className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-colors ${
                          done
                            ? "bg-[#556B2F] border-[#556B2F] text-white"
                            : "border-[#556B2F] bg-white text-transparent"
                        }`}
                      >
                        {done && <Check className="h-4 w-4 stroke-[2.75]" />}
                      </span>
                    </button>

                    <div className="flex-1 min-w-0 space-y-1 pt-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3
                          className={`text-sm sm:text-base font-semibold leading-snug ${
                            done ? "line-through text-[#495238]" : "text-[#1F2414]"
                          }`}
                        >
                          {act}
                        </h3>
                        <span className="shrink-0 rounded-full bg-[#E2EFE9] text-[#1E3F31] px-2.5 py-0.5 text-[11px] font-semibold">
                          {t.verified}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-[#495238]">
                        {stage.stage_names[lang]} · {humanizeTrustSource(stage.trust.source, lang)}
                      </p>
                    </div>

                    <button
                      type="button"
                      aria-label={`${t.listen}: ${act}`}
                      onClick={() => speakText(`task-${idx}`, act)}
                      className="w-11 h-11 rounded-full bg-[#F1EDE1] border border-[#C9C4B0] text-[#556B2F] flex items-center justify-center shrink-0 hover:bg-[#EAD9B5] transition-colors"
                    >
                      {speakingKey === `task-${idx}` ? (
                        <VolumeX className="h-4 w-4" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Compact At-a-Glance Summary Tiles (tap to open full module) */}
          <section aria-label="Farm summary" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* 1. Weather Summary (tap to expand details) */}
            <button
              type="button"
              onClick={() => setWeatherExpanded((prev) => !prev)}
              aria-expanded={weatherExpanded}
              className="rounded-2xl border border-[#C9C4B0] bg-white p-4 text-left space-y-2 hover:bg-[#F1EDE1] transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#1F2414]">
                  <CloudRain className="h-4 w-4 text-[#556B2F]" />
                  {t.weatherTitle}
                </span>
                <span className="font-mono text-[11px] text-[#495238] tabular-nums">
                  {emergencyAlerts.length > 0
                    ? `${emergencyAlerts.length} ${lang === "mr" ? "सूचना" : lang === "hi" ? "अलर्ट" : "alert"}`
                    : lang === "mr"
                    ? "सुरक्षित"
                    : lang === "hi"
                    ? "सामान्य"
                    : "OK"}
                </span>
              </div>
              <div className="font-mono text-sm font-bold text-[#1F2414] tabular-nums">
                {weather.current_temp_c !== null ? `${weather.current_temp_c}°C` : "—"} ·{" "}
                {weather.rain_next_72h_mm !== null
                  ? `${weather.rain_next_72h_mm} ${lang === "mr" ? "मिमी" : lang === "hi" ? "मिमी" : "mm"}`
                  : "—"}{" "}
                ·{" "}
                {weather.max_wind_kmh !== null
                  ? `${weather.max_wind_kmh} ${lang === "mr" ? "किमी/तास" : lang === "hi" ? "किमी/घंटा" : "km/h"}`
                  : "—"}
              </div>
              {emergencyAlerts[0] ? (
                <p className="text-xs font-medium text-[#6D2812]">{emergencyAlerts[0].title}</p>
              ) : (
                <p className="text-xs text-[#495238]">{t.noWeatherRisks}</p>
              )}
              {weatherExpanded && (
                <div className="pt-2 border-t border-[#C9C4B0] grid grid-cols-2 gap-1.5 text-[11px] font-mono text-[#495238] tabular-nums">
                  <span>
                    {lang === "mr" ? "३ दिवस कमाल:" : lang === "hi" ? "3-दिन अधिकतम:" : "3d max:"}{" "}
                    {weather.max_temp_next_3d_c !== null ? `${weather.max_temp_next_3d_c}°C` : "—"}
                  </span>
                  <span>
                    {lang === "mr" ? "३० दिवस सरासरी:" : lang === "hi" ? "30-दिन औसत:" : "30d avg:"}{" "}
                    {weather.hist_30d_avg_temp_c !== null ? `${weather.hist_30d_avg_temp_c}°C` : "—"}
                  </span>
                </div>
              )}
            </button>

            {/* 2. Stage NPK Summary -> Inputs tab */}
            <button
              type="button"
              onClick={() => navigateTo("inputs")}
              className="rounded-2xl border border-[#C9C4B0] bg-white p-4 text-left space-y-2 hover:bg-[#F1EDE1] transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#1F2414]">
                  <FlaskConical className="h-4 w-4 text-[#556B2F]" />
                  {t.npkTitle}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-[#556B2F]" />
              </div>
              <div className="font-mono text-sm font-bold text-[#1F2414] tabular-nums">
                N {fertilizer.nitrogen_kg} · P {fertilizer.phosphorus_kg} · K {fertilizer.potassium_kg}{" "}
                {lang === "mr" || lang === "hi" ? "किलो" : "kg"}
              </div>
              <p className="text-xs text-[#495238]">
                {fertilizer.area_acres.toFixed(1)} {t.acres} ({nPerAcre}/{pPerAcre}/{kPerAcre} {t.perAcre})
              </p>
            </button>

            {/* 3. Nearest Mandi -> Mandi tab */}
            <button
              type="button"
              onClick={() => setActiveTab("mandi")}
              className="rounded-2xl border border-[#C9C4B0] bg-white p-4 text-left space-y-2 hover:bg-[#F1EDE1] transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#1F2414]">
                  <Store className="h-4 w-4 text-[#556B2F]" />
                  {t.nearbyMandis}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-[#556B2F]" />
              </div>
              {mandi.nearby_mandis[0] && (
                <>
                  <div className="text-sm font-bold text-[#1F2414] truncate">
                    {mandi.nearby_mandis[0].name}
                  </div>
                  <p className="font-mono text-xs text-[#495238] tabular-nums">
                    {mandi.nearby_mandis[0].distance_km}{" "}
                    {lang === "mr" || lang === "hi" ? "किमी" : "km"} · {t.transportPrefix}₹
                    {mandi.nearby_mandis[0].est_transport_cost_per_qtl_inr}
                    {t.transportPerQtl}
                  </p>
                </>
              )}
            </button>
          </section>

          {/* Single Overview Provenance Drawer */}
          <div ref={trustSectionRef}>
            <TrustPanel
              id="overview-trust-panel"
              trust={heroTrust}
              lang={lang}
              open={heroTrustOpen}
              onOpenChange={setHeroTrustOpen}
            />
          </div>
        </div>
      )}

      {activeTab === "disease" && <DiseaseScannerPanel lang={lang} farm={data} />}
      {activeTab === "mandi" && <MandiAdvisorPanel lang={lang} farm={data} filterOverride={mandiOverride} />}
      {activeTab === "more" && (
        <div className="space-y-4">
          <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-[#C9C4B0] bg-white p-1.5">
            {MORE_TABS.map((sub) => {
              const Icon = sub.icon;
              const active = moreTab === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setMoreTab(sub.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full min-h-[42px] px-4 py-1.5 text-xs font-semibold transition-colors ${
                    active ? "bg-[#556B2F] text-white" : "bg-[#F1EDE1] text-[#495238] hover:bg-[#EAD9B5]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{sub.labels[lang]}</span>
                </button>
              );
            })}
          </div>
          {moreTab === "inputs" && <InputPricesPanel lang={lang} farm={data} />}
          {moreTab === "diary" && <FarmDiaryPanel lang={lang} farm={data} />}
          {moreTab === "schemes" && <SchemesPanel lang={lang} farm={data} />}
        </div>
      )}

      {/* Sticky Mobile Bottom Nav (4 clean destinations so Floating Chatbot Icon has breathing room) */}
      <nav
        aria-label="Primary mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 sm:hidden bg-white border-t border-[#C9C4B0] px-3 py-2 flex items-center justify-around gap-1"
      >
        {PRIMARY_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center min-w-[60px] min-h-[48px] text-xs font-semibold ${
                active ? "text-[#556B2F]" : "text-[#495238]"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.labels[lang]}</span>
            </button>
          );
        })}
      </nav>

      {/* Floating Chatbot Icon + Slide-up Voice/Text Chat Drawer */}
      <SpeakChatDrawer lang={lang} farm={data} onExecuteAction={handleVoiceAction} />
    </div>
  );
}
