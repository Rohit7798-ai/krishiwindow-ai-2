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
  Mic,
  ShoppingBag,
  Sprout,
  Store,
  Volume2,
  VolumeX,
  Wind,
} from "lucide-react";
import type { FarmContextResponse, Lang } from "@/lib/types";
import { DiseaseScannerPanel } from "./DiseaseScannerPanel";
import { FarmDiaryPanel } from "./FarmDiaryPanel";
import { InputPricesPanel } from "./InputPricesPanel";
import { MandiAdvisorPanel } from "./MandiAdvisorPanel";
import { ReachPanel } from "./ReachPanel";
import { SchemesPanel } from "./SchemesPanel";
import { TrustPanel } from "./TrustPanel";

type PrimaryTab = "overview" | "disease" | "reach" | "mandi" | "more";
type MoreSubTab = "inputs" | "diary" | "schemes";

const PRIMARY_TABS: { id: PrimaryTab; labels: Record<Lang, string>; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", labels: { en: "Today", mr: "आज", hi: "आज" }, icon: LayoutDashboard },
  { id: "disease", labels: { en: "Scan", mr: "तपासणी", hi: "स्कैन" }, icon: Camera },
  { id: "reach", labels: { en: "Speak", mr: "बोला", hi: "बोलें" }, icon: Mic },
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
    stageGuide: "Stage guide",
    quickTools: "Quick tools",
    moreTools: "Records & Schemes",
    speak: "Speak",
    cropStageTitle: "Crop Stage & Actions",
    dayPrefix: "DAS",
    weatherTitle: "Weather & Risk Alerts",
    sprayOk: "Spray Window OK",
    avoidSpray: "Avoid Spraying",
    currentTemp: "Current",
    rain72h: "Rain (72h)",
    maxWind: "Max Wind",
    noWeatherRisks: "No stage-specific weather risks triggered for the next 72 hours.",
    npkTitle: "Stage-Based NPK",
    stageDose: "Stage Dose",
    nitrogen: "Nitrogen (N)",
    phosphorus: "Phosphorus (P)",
    potassium: "Potassium (K)",
    compareInputs: "Compare Input Prices",
    nearbyMandis: "Nearby Mandis",
    bestMandiLink: "Best-Mandi & Sell/Store",
    diseaseRefTitle: "Verified Disease & Pest Reference",
    openScanner: "Open Scanner",
    symptoms: "Symptoms:",
    source: "Source:",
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
    stageGuide: "अवस्था मार्गदर्शक",
    quickTools: "त्वरित साधने",
    moreTools: "नोंदी व योजना",
    speak: "बोला",
    cropStageTitle: "पीक अवस्था व कामे",
    dayPrefix: "दिवस",
    weatherTitle: "हवामान व धोका इशारे",
    sprayOk: "फवारणीस योग्य",
    avoidSpray: "फवारणी टाळा",
    currentTemp: "सध्याचे तापमान",
    rain72h: "पाऊस (७२ तास)",
    maxWind: "कमाल वारा",
    noWeatherRisks: "पुढील ७२ तासांत पिकाच्या अवस्थेनुसार कोणताही हवामान धोका नाही.",
    npkTitle: "अवस्थेनुसार NPK खत",
    stageDose: "अवस्था मात्रा",
    nitrogen: "नत्र (N)",
    phosphorus: "स्फुरद (P)",
    potassium: "पालाश (K)",
    compareInputs: "निविष्ठा भाव पहा",
    nearbyMandis: "जवळच्या बाजार समित्या",
    bestMandiLink: "सर्वोत्तम मंडी व विक्री",
    diseaseRefTitle: "प्रमाणित रोग व कीड संदर्भ",
    openScanner: "स्कॅनर उघडा",
    symptoms: "लक्षणे:",
    source: "स्रोत:",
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
    stageGuide: "अवस्था गाइड",
    quickTools: "त्वरित उपकरण",
    moreTools: "डायरी व योजनाएं",
    speak: "बोलें",
    cropStageTitle: "फसल अवस्था व कार्य",
    dayPrefix: "दिन",
    weatherTitle: "मौसम व जोखिम अलर्ट",
    sprayOk: "छिड़काव के लिए ठीक",
    avoidSpray: "छिड़काव टालें",
    currentTemp: "वर्तमान",
    rain72h: "बारिश (72 घंटे)",
    maxWind: "अधिकतम हवा",
    noWeatherRisks: "अगले 72 घंटों में फसल अवस्था के अनुसार कोई मौसम जोखिम नहीं है।",
    npkTitle: "अवस्था अनुसार NPK खाद",
    stageDose: "अवस्था खुराक",
    nitrogen: "नाइट्रोजन (N)",
    phosphorus: "फॉस्फोरस (P)",
    potassium: "पोटाश (K)",
    compareInputs: "इनपुट भाव देखें",
    nearbyMandis: "नज़दीकी मंडियां",
    bestMandiLink: "सर्वश्रेष्ठ मंडी व सलाह",
    diseaseRefTitle: "प्रमाणित रोग व कीट संदर्भ",
    openScanner: "स्कैनर खोलें",
    symptoms: "लक्षण:",
    source: "स्रोत:",
    acres: "एकड़",
    perAcre: "किग्रा/एकड़",
    transportPrefix: "परिवहन ~",
    transportPerQtl: "/क्विं.",
    confidenceHigh: "उच्च विश्वास",
    confidenceMedium: "मध्यम विश्वास",
    confidenceLow: "कम विश्वास",
  },
};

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
  const trustSectionRef = useRef<HTMLDivElement | null>(null);

  const navigateTo = (target: "overview" | "disease" | "inputs" | "mandi" | "diary" | "schemes") => {
    if (target === "inputs" || target === "diary" || target === "schemes") {
      setMoreTab(target);
      setActiveTab("more");
    } else {
      setActiveTab(target);
    }
  };

  const { location, area, stage, weather, fertilizer, mandi, disease } = data;
  const t = LABELS[lang];

  const acresSafe = Math.max(fertilizer.area_acres, 0.01);
  const nPerAcre = (fertilizer.nitrogen_kg / acresSafe).toFixed(1);
  const pPerAcre = (fertilizer.phosphorus_kg / acresSafe).toFixed(1);
  const kPerAcre = (fertilizer.potassium_kg / acresSafe).toFixed(1);

  const emergencyAlerts = useMemo(() => {
    const items = [...weather.alerts];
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

  const speakText = (key: string, text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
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
    trustSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const completedCount = localizedActions.filter((_, idx) => checkedTasks[idx]).length;

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-24 sm:pb-8">
      {/* Compact Plot & Weather Strip */}
      <section
        aria-label="Plot and weather strip"
        className="rounded-2xl border border-[#CFC3CE] bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 font-semibold text-sm text-[#1E1A1E]">
            <Sprout className="h-4 w-4 text-[#260337] shrink-0" />
            <span>
              {data.crop_names[lang]} · {location.taluka_names[lang]}
              {location.village_name ? ` (${location.village_name})` : ""} ·{" "}
              <span className="font-mono tabular-nums">{area.acres.toFixed(1)} {t.acres}</span>
            </span>
          </span>
          <span className="rounded-full bg-[#FAF1F7] border border-[#CFC3CE] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#260337] tabular-nums">
            {stage.days_after_sowing !== null ? `${t.dayPrefix} ${stage.days_after_sowing}` : stage.day_range}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-xs text-[#4C444D] tabular-nums">
            <CloudRain className="h-3.5 w-3.5 text-[#B45309]" />
            {weather.rain_next_72h_mm !== null ? `${weather.rain_next_72h_mm}mm` : "—"} ·{" "}
            {weather.current_temp_c !== null ? `${weather.current_temp_c}°C` : "—"}
          </span>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
              weather.spray_window_ok
                ? "bg-[#DCFCE7] text-[#14532D]"
                : "bg-[#FEF3C7] text-[#78350F]"
            }`}
          >
            <Wind className="h-3.5 w-3.5" />
            {weather.spray_window_ok ? t.sprayOk : t.avoidSpray}
          </span>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 min-h-[40px] rounded-full border border-[#CFC3CE] bg-[#FAF1F7] px-3.5 py-1.5 text-xs font-semibold text-[#1E1A1E] hover:bg-[#F4ECF1] transition-colors"
          >
            <Edit3 className="h-3.5 w-3.5 text-[#260337]" />
            {t.editFarm}
          </button>
        </div>
      </section>

      {/* Desktop Top Pill Navigation (hidden on mobile where sticky bottom bar is used) */}
      <nav aria-label="Dashboard sections" className="hidden sm:block">
        <div className="inline-flex gap-1.5 rounded-2xl border border-[#CFC3CE] bg-white p-1.5">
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
                    ? "bg-[#260337] text-white"
                    : "bg-[#FAF1F7] text-[#4C444D] hover:bg-[#F4ECF1] hover:text-[#1E1A1E]"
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
          {/* Emergency Alert Banner (only shown when urgent rule triggers) */}
          {topAlert && (
            <section
              aria-label="Emergency alert"
              className={`rounded-2xl border p-4 space-y-2 ${
                topAlert.severity === "critical"
                  ? "border-[#BA1A1A] bg-[#FFDAD6] text-[#93000A]"
                  : "border-[#B45309] bg-[#FEF3C7] text-[#78350F]"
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
            <div className="rounded-2xl border border-[#CFC3CE] bg-white px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[#4C444D]">
                <Calendar className="h-4 w-4 text-[#166534] shrink-0" />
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
                className="shrink-0 rounded-full bg-[#FAF1F7] border border-[#CFC3CE] px-3 py-1.5 text-xs font-semibold text-[#260337] hover:bg-[#F4ECF1]"
              >
                {t.editFarm}
              </button>
            </div>
          )}
          {/* Top Decision Hero Card */}
          <section aria-labelledby="hero-decision-heading" className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-[#4C444D]">{t.topDecision}</span>
              <span className="font-mono text-xs text-[#4C444D] tabular-nums">
                {location.district_names[lang]} · KVK {location.kvk.phone}
              </span>
            </div>

            <article className="rounded-3xl bg-[#260337] text-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] text-[#14532D] px-3 py-1 text-xs font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {topAlert ? t.priorityWeather : t.priorityStage}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] text-[#14532D] px-3 py-1 text-xs font-semibold">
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
                  className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-full bg-white text-[#260337] text-sm font-semibold hover:bg-[#FAF1F7] active:scale-[0.99] transition-transform"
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
              <h2 id="checklist-heading" className="text-lg font-bold text-[#1E1A1E] flex items-center gap-2">
                <Leaf className="h-4 w-4 text-[#260337]" />
                {t.todaysChecklist}
              </h2>
              <span className="rounded-full bg-[#F4ECF1] px-2.5 py-0.5 font-mono text-xs font-medium text-[#4C444D] tabular-nums">
                {completedCount}/{localizedActions.length} {t.tasks}
              </span>
            </div>

            <div className="rounded-2xl bg-white border border-[#CFC3CE] divide-y divide-[#CFC3CE]">
              {localizedActions.map((act, idx) => {
                const done = !!checkedTasks[idx];
                return (
                  <div key={idx} className="p-3.5 sm:p-4 flex items-start gap-3">
                    <button
                      type="button"
                      aria-pressed={done}
                      aria-label={act}
                      onClick={() => toggleTask(idx)}
                      className="min-w-[44px] min-h-[44px] -m-1.5 flex items-center justify-center shrink-0"
                    >
                      <span
                        className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-colors ${
                          done
                            ? "bg-[#260337] border-[#260337] text-white"
                            : "border-[#260337] bg-white text-transparent"
                        }`}
                      >
                        <Check className="h-4 w-4" />
                      </span>
                    </button>

                    <div className="flex-1 min-w-0 space-y-1 pt-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3
                          className={`text-sm sm:text-base font-semibold leading-snug ${
                            done ? "line-through text-[#4C444D]" : "text-[#1E1A1E]"
                          }`}
                        >
                          {act}
                        </h3>
                        <span className="shrink-0 rounded-full bg-[#DCFCE7] text-[#14532D] px-2.5 py-0.5 text-[11px] font-semibold">
                          {t.verified}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-[#4C444D]">
                        {stage.stage_names[lang]} · {stage.trust.source}
                      </p>
                    </div>

                    <button
                      type="button"
                      aria-label={`${t.listen}: ${act}`}
                      onClick={() => speakText(`task-${idx}`, act)}
                      className="w-11 h-11 rounded-full bg-[#FAF1F7] border border-[#CFC3CE] text-[#260337] flex items-center justify-center shrink-0 hover:bg-[#F4ECF1] transition-colors"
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
            {/* 1. Weather Summary */}
            <div className="rounded-2xl border border-[#CFC3CE] bg-white p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#1E1A1E]">
                  <CloudRain className="h-4 w-4 text-[#260337]" />
                  {t.weatherTitle}
                </span>
                <span className="font-mono text-[11px] text-[#4C444D] tabular-nums">
                  {weather.alerts.length > 0 ? `${weather.alerts.length} alert` : "OK"}
                </span>
              </div>
              <div className="font-mono text-sm font-bold text-[#1E1A1E] tabular-nums">
                {weather.current_temp_c !== null ? `${weather.current_temp_c}°C` : "—"} ·{" "}
                {weather.rain_next_72h_mm !== null ? `${weather.rain_next_72h_mm} mm` : "—"} ·{" "}
                {weather.max_wind_kmh !== null ? `${weather.max_wind_kmh} km/h` : "—"}
              </div>
              {weather.alerts[0] ? (
                <p className="text-xs font-medium text-[#78350F]">{weather.alerts[0].title}</p>
              ) : (
                <p className="text-xs text-[#4C444D]">{t.noWeatherRisks}</p>
              )}
            </div>

            {/* 2. Stage NPK Summary -> Inputs tab */}
            <button
              type="button"
              onClick={() => navigateTo("inputs")}
              className="rounded-2xl border border-[#CFC3CE] bg-white p-4 text-left space-y-2 hover:bg-[#FAF1F7] transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#1E1A1E]">
                  <FlaskConical className="h-4 w-4 text-[#166534]" />
                  {t.npkTitle}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-[#260337]" />
              </div>
              <div className="font-mono text-sm font-bold text-[#1E1A1E] tabular-nums">
                N {fertilizer.nitrogen_kg} · P {fertilizer.phosphorus_kg} · K {fertilizer.potassium_kg} kg
              </div>
              <p className="text-xs text-[#4C444D]">
                {fertilizer.area_acres.toFixed(1)} {t.acres} ({nPerAcre}/{pPerAcre}/{kPerAcre} {t.perAcre})
              </p>
            </button>

            {/* 3. Nearest Mandi -> Mandi tab */}
            <button
              type="button"
              onClick={() => setActiveTab("mandi")}
              className="rounded-2xl border border-[#CFC3CE] bg-white p-4 text-left space-y-2 hover:bg-[#FAF1F7] transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#1E1A1E]">
                  <Store className="h-4 w-4 text-[#166534]" />
                  {t.nearbyMandis}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-[#260337]" />
              </div>
              {mandi.nearby_mandis[0] && (
                <>
                  <div className="text-sm font-bold text-[#1E1A1E] truncate">
                    {mandi.nearby_mandis[0].name}
                  </div>
                  <p className="font-mono text-xs text-[#4C444D] tabular-nums">
                    {mandi.nearby_mandis[0].distance_km} km · {t.transportPrefix}₹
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
      {activeTab === "mandi" && <MandiAdvisorPanel lang={lang} farm={data} />}
      {activeTab === "reach" && <ReachPanel lang={lang} farm={data} onNavigateTab={navigateTo} />}
      {activeTab === "more" && (
        <div className="space-y-4">
          <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-[#CFC3CE] bg-white p-1.5">
            {MORE_TABS.map((sub) => {
              const Icon = sub.icon;
              const active = moreTab === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setMoreTab(sub.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full min-h-[42px] px-4 py-1.5 text-xs font-semibold transition-colors ${
                    active ? "bg-[#260337] text-white" : "bg-[#FAF1F7] text-[#4C444D] hover:bg-[#F4ECF1]"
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

      {/* Sticky Mobile Bottom Nav (5 core destinations) */}
      <nav
        aria-label="Primary mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 sm:hidden bg-white border-t border-[#CFC3CE] px-3 py-2 flex items-center justify-around gap-1"
      >
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[48px] text-xs font-semibold ${
            activeTab === "overview" ? "text-[#260337]" : "text-[#4C444D]"
          }`}
        >
          <LayoutDashboard className="h-5 w-5" />
          <span>{PRIMARY_TABS[0].labels[lang]}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("disease")}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[48px] text-xs font-semibold ${
            activeTab === "disease" ? "text-[#260337]" : "text-[#4C444D]"
          }`}
        >
          <Camera className="h-5 w-5" />
          <span>{PRIMARY_TABS[1].labels[lang]}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("reach")}
          className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 rounded-full bg-[#260337] text-white text-sm font-semibold shadow-sm"
        >
          <Mic className="h-4 w-4" />
          <span>{PRIMARY_TABS[2].labels[lang]}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("mandi")}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[48px] text-xs font-semibold ${
            activeTab === "mandi" ? "text-[#260337]" : "text-[#4C444D]"
          }`}
        >
          <Store className="h-5 w-5" />
          <span>{PRIMARY_TABS[3].labels[lang]}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("more")}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[48px] text-xs font-semibold ${
            activeTab === "more" ? "text-[#260337]" : "text-[#4C444D]"
          }`}
        >
          <Grid2x2 className="h-5 w-5" />
          <span>{PRIMARY_TABS[4].labels[lang]}</span>
        </button>
      </nav>
    </div>
  );
}
