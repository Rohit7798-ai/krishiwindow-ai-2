"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bug,
  Camera,
  Check,
  Loader2,
  PhoneCall,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import { localizeDiseaseText } from "@/lib/i18n";
import type { DiseaseScanResponse, FarmContextResponse, Lang } from "@/lib/types";
import { compressImageFile, fetchWithRetry } from "@/lib/network";
import { TrustPanel } from "./TrustPanel";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const LABELS: Record<Lang, Record<string, string>> = {
  en: {
    title: "Crop Health Scanner",
    subtitle: "Upload a leaf photo and/or pick observed symptoms. Treatments come only from verified ICAR/MPKV guides.",
    changePhoto: "Retake",
    uploadPhoto: "Upload Leaf / Crop Photo",
    removePhoto: "Remove",
    photoReady: "Photo ready for scan",
    symptomsLabel: "Observed Symptoms (select all that match)",
    notesLabel: "Additional Field Notes (optional)",
    notesPlaceholder: "e.g. Yellowing margins on lower leaves, whiteflies under leaves, started after rain...",
    scanning: "Analyzing Symptoms...",
    scanBtn: "Scan Crop Issue",
    emptyError: "Upload a leaf/crop photo or select/describe at least one symptom.",
    resultsTitle: "Likely diagnosis",
    modePrefix: "Mode:",
    modeGemini: "Gemini Vision + Verified KB",
    modeDet: "Deterministic Symptom Match",
    kvkTitle: "Low Confidence — KVK Expert Verification Recommended",
    callKvk: "Call KVK",
    followUpTitle: "Follow-up Questions to Confirm:",
    matchedLabel: "Matched:",
    treatmentTitle: "Recommended Action (ICAR/MPKV Reference)",
    stepsLabel: "steps",
    topMatch: "Candidate match",
    verifiedGuide: "AI / Symptom Match",
    listen: "Listen",
    stopAudio: "Stop",
    whyThis: "Why this?",
    otherCandidates: "Other possible matches",
  },
  mr: {
    title: "पीक आरोग्य स्कॅनर",
    subtitle: "पानाचा फोटो अपलोड करा आणि/किंवा लक्षणे निवडा. उपचार केवळ प्रमाणित ICAR/MPKV मार्गदर्शक तत्त्वांवर आधारित आहेत.",
    changePhoto: "पुन्हा घ्या",
    uploadPhoto: "पानाचा / पिकाचा फोटो अपलोड करा",
    removePhoto: "काढा",
    photoReady: "फोटो तपासणीसाठी तयार",
    symptomsLabel: "दिसणारी लक्षणे (लागू होणारी सर्व निवडा)",
    notesLabel: "अतिरिक्त शेत नोंदी (ऐच्छिक)",
    notesPlaceholder: "उदा. खालच्या पानांच्या कडा पिवळ्या पडल्या आहेत, पानांखाली पांढरी माशी आहे...",
    scanning: "लक्षणे तपासत आहे...",
    scanBtn: "रोग / कीड तपासा",
    emptyError: "कृपया फोटो अपलोड करा किंवा किमान एक लक्षण निवडा/लिहा.",
    resultsTitle: "संभाव्य निदान",
    modePrefix: "पद्धत:",
    modeGemini: "जेमिनी व्हिजन + प्रमाणित माहिती",
    modeDet: "नियमाधारित लक्षण जुळणी",
    kvkTitle: "कमी खात्री — केव्हीके (KVK) तज्ज्ञ सल्ला आवश्यक",
    callKvk: "KVK ला कॉल करा",
    followUpTitle: "खात्रीसाठी पुढील प्रश्न:",
    matchedLabel: "जुळलेली लक्षणे:",
    treatmentTitle: "शिफारस केलेले उपाय (ICAR/MPKV संदर्भ)",
    stepsLabel: "पायऱ्या",
    topMatch: "संभाव्य जुळणी",
    verifiedGuide: "AI / लक्षण जुळणी",
    listen: "ऐका",
    stopAudio: "थांबवा",
    whyThis: "हे का?",
    otherCandidates: "इतर संभाव्य रोग",
  },
  hi: {
    title: "फसल स्वास्थ्य स्कैनर",
    subtitle: "पत्ती की फोटो अपलोड करें और/या लक्षण चुनें। उपचार केवल प्रमाणित ICAR/MPKV गाइड से हैं।",
    changePhoto: "फिर लें",
    uploadPhoto: "पत्ती / फसल की फोटो अपलोड करें",
    removePhoto: "हटाएं",
    photoReady: "फोटो स्कैन के लिए तैयार",
    symptomsLabel: "दिखने वाले लक्षण (सभी लागू चुनें)",
    notesLabel: "अतिरिक्त खेत नोट्स (वैकल्पिक)",
    notesPlaceholder: "जैसे निचली पत्तियों के किनारे पीले पड़ना, पत्तियों के नीचे सफेद मक्खी...",
    scanning: "लक्षणों की जांच हो रही है...",
    scanBtn: "रोग / कीट स्कैन करें",
    emptyError: "कृपया फोटो अपलोड करें या कम से कम एक लक्षण चुनें/लिखें।",
    resultsTitle: "संभावित पहचान",
    modePrefix: "मोड:",
    modeGemini: "जेमिनी विज़न + प्रमाणित गाइड",
    modeDet: "नियम-आधारित लक्षण मिलान",
    kvkTitle: "कम विश्वास — KVK विशेषज्ञ से पुष्टि अनुशंसित",
    callKvk: "KVK कॉल करें",
    followUpTitle: "पुष्टि के लिए अगले प्रश्न:",
    matchedLabel: "मिले लक्षण:",
    treatmentTitle: "प्रमाणित ICAR/MPKV उपचार कदम",
    stepsLabel: "कदम",
    topMatch: "शीर्ष मिलान",
    verifiedGuide: "प्रमाणित गाइड",
    listen: "सुनें",
    stopAudio: "रोकें",
    whyThis: "यह क्यों?",
    otherCandidates: "अन्य संभावित रोग",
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

export function DiseaseScannerPanel({ lang, farm }: Props) {
  const t = LABELS[lang];
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [symptomsText, setSymptomsText] = useState("");
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>("image/jpeg");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DiseaseScanResponse | null>(null);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [speaking, setSpeaking] = useState(false);
  const [trustOpen, setTrustOpen] = useState(false);
  const [confirmedFollowUps, setConfirmedFollowUps] = useState<Record<number, boolean>>({});
  const [shareDone, setShareDone] = useState(false);
  const trustRef = useRef<HTMLDivElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);

  const showError = (msg: string) => {
    setError(msg);
    window.requestAnimationFrame(() => {
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  const symptomOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const d of farm.disease.available_diseases) {
      for (const s of d.symptoms) unique.add(s);
    }
    return Array.from(unique);
  }, [farm.disease.available_diseases]);

  const toggleSymptom = (symptom: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(symptom) ? prev.filter((item) => item !== symptom) : [...prev, symptom]
    );
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 1024, 0.75);
      setImageMimeType(compressed.mimeType);
      setPreviewUrl(compressed.previewUrl);
      setImageBase64(compressed.base64);
    } catch {
      showError(
        lang === "mr"
          ? "फोटो प्रक्रिया करता आली नाही. कृपया दुसरा फोटो निवडा."
          : lang === "hi"
          ? "फोटो प्रोसेस नहीं हो सका। कृपया दूसरी फोटो चुनें।"
          : "Could not process image. Please try another photo."
      );
    }
  };

  const runScan = async (extraNotes?: string) => {
    const combinedNotes = [symptomsText.trim(), extraNotes?.trim()].filter(Boolean).join(" ");
    if (!imageBase64 && selectedSymptoms.length === 0 && !combinedNotes) {
      showError(t.emptyError);
      return;
    }

    setLoading(true);
    setError(null);
    setCheckedSteps({});
    try {
      const res = await fetchWithRetry(`${API_BASE}/api/v1/disease/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          crop_id: farm.crop_id,
          district: farm.location.district,
          lang,
          symptoms_text: combinedNotes || null,
          selected_symptoms: selectedSymptoms,
          image_base64: imageBase64,
          image_mime_type: imageBase64 ? imageMimeType : null,
        }),
      });
      const data: DiseaseScanResponse = await res.json();
      setResult(data);
    } catch (err) {
      const fallbackErr =
        lang === "mr"
          ? "रोग तपासणी करता आली नाही."
          : lang === "hi"
          ? "रोग स्कैन नहीं हो सका।"
          : "Unable to run disease scan.";
      showError(err instanceof Error && err.message && err.message !== "Failed to fetch" ? err.message : fallbackErr);
    } finally {
      setLoading(false);
    }
  };

  const shareDiagnosis = async () => {
    if (!topCandidate) return;
    const summary = `${farm.crop_names[lang]} - ${topCandidate.names[lang] ?? topCandidate.names.en} (${Math.round(topCandidate.confidence_score * 100)}%). KVK: ${result?.kvk_referral.phone ?? ""}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: farm.crop_names[lang], text: summary });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(summary);
      }
      setShareDone(true);
      window.setTimeout(() => setShareDone(false), 2500);
    } catch {
      // ignore cancelled share
    }
  };

  const handleFollowUpRescan = () => {
    if (!result) return;
    const confirmedText = result.follow_up_questions
      .filter((_, idx) => confirmedFollowUps[idx])
      .join(" ");
    if (!confirmedText) return;
    void runScan(confirmedText);
  };

  const handleScan = (e: React.FormEvent) => {
    e.preventDefault();
    void runScan();
  };

  const speakDiagnosis = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = TTS_LOCALE[lang];
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const topCandidate = result?.candidates[0] ?? null;
  const secondaryCandidates = result?.candidates.slice(1) ?? [];
  const isLowConfidence = !!(
    result?.requires_kvk_referral || topCandidate?.confidence_level === "low"
  );

  return (
    <div className="space-y-4">
      {/* Scanner Input Card */}
      <section className="rounded-2xl border border-[#C9C4B0] bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-base sm:text-lg font-bold text-[#1F2414]">
              <Camera className="h-4 w-4 text-[#556B2F]" />
              {t.title} ({farm.crop_names[lang]})
            </h3>
            <p className="mt-0.5 text-xs text-[#495238]">{t.subtitle}</p>
          </div>
          <a
            href={`tel:${farm.location.kvk.phone}`}
            className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-full bg-[#F1EDE1] border border-[#C9C4B0] px-3 py-1.5 font-mono text-xs font-medium text-[#556B2F] tabular-nums"
          >
            <PhoneCall className="h-3.5 w-3.5" />
            KVK: {farm.location.kvk.phone}
          </a>
        </div>

        <form onSubmit={handleScan} className="space-y-4">
          {/* Scanned Photo Strip or Upload Trigger */}
          {previewUrl ? (
            <div className="rounded-2xl bg-[#F1EDE1] border border-[#C9C4B0] p-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Crop preview"
                  className="w-12 h-12 rounded-xl object-cover border border-[#C9C4B0] shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1F2414] truncate">
                    {farm.crop_names[lang]}
                  </p>
                  <p className="font-mono text-xs text-[#495238]">{t.photoReady}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <label className="inline-flex cursor-pointer items-center gap-1.5 min-h-[40px] px-3 rounded-full bg-white border border-[#C9C4B0] text-xs font-semibold text-[#556B2F] hover:bg-[#EAD9B5]">
                  <Camera className="h-3.5 w-3.5" />
                  <span>{t.changePhoto}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewUrl(null);
                    setImageBase64(null);
                  }}
                  className="min-h-[40px] px-3 rounded-full text-xs font-semibold text-[#C65D36] hover:bg-[#FCE8E0]"
                >
                  {t.removePhoto}
                </button>
              </div>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center justify-center gap-2 min-h-[56px] rounded-2xl border-2 border-dashed border-[#C9C4B0] bg-[#F1EDE1] px-4 py-3 text-sm font-semibold text-[#556B2F] hover:bg-[#EAD9B5] transition-colors">
              <Upload className="h-4 w-4" />
              <span>{t.uploadPhoto}</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleImageChange}
                className="hidden"
              />
            </label>
          )}

          {/* Symptom Chips */}
          <div>
            <label className="block text-xs font-semibold text-[#495238] mb-2">
              {t.symptomsLabel}
            </label>
            <div className="flex flex-wrap gap-2">
              {symptomOptions.map((symptom) => {
                const active = selectedSymptoms.includes(symptom);
                return (
                  <button
                    key={symptom}
                    type="button"
                    onClick={() => toggleSymptom(symptom)}
                    className={`min-h-[40px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? "border-[#556B2F] bg-[#556B2F] text-white"
                        : "border-[#C9C4B0] bg-[#F1EDE1] text-[#1F2414] hover:bg-[#EAD9B5]"
                    }`}
                  >
                    {localizeDiseaseText(symptom, lang)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Free-text Notes */}
          <div>
            <label className="block text-xs font-semibold text-[#495238] mb-1.5">
              {t.notesLabel}
            </label>
            <textarea
              rows={2}
              value={symptomsText}
              onChange={(e) => setSymptomsText(e.target.value)}
              placeholder={t.notesPlaceholder}
              className="w-full rounded-xl border border-[#C9C4B0] bg-white px-3.5 py-2.5 text-sm text-[#1F2414] focus:border-[#556B2F] focus:outline-none"
            />
          </div>

          {error && (
            <div
              ref={errorRef}
              role="alert"
              className="rounded-xl border border-[#C65D36]/40 bg-[#FCE8E0] px-3.5 py-2.5 text-xs font-semibold text-[#6D2812] flex items-center gap-2"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#C65D36]" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] rounded-full bg-[#556B2F] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#354414] disabled:opacity-60 transition-colors"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            {loading ? t.scanning : t.scanBtn}
          </button>
        </form>
      </section>

      {/* Scan Results */}
      {result && (
        <div className="space-y-4">
          {/* KVK Escalation Banner when low confidence or referral required */}
          {isLowConfidence && (
            <article className="rounded-2xl border border-[#C65D36]/40 bg-[#FCE8E0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="h-5 w-5 shrink-0 text-[#C65D36] mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-[#6D2812]">{t.kvkTitle}</div>
                  <p className="mt-0.5 text-xs text-[#6D2812]">
                    {result.kvk_referral.name} ({result.kvk_referral.location}) ·{" "}
                    <span className="font-mono font-semibold">{result.kvk_referral.phone}</span>
                  </p>
                </div>
              </div>
              <a
                href={`tel:${result.kvk_referral.phone}`}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-full bg-white text-[#556B2F] border border-[#C9C4B0] text-xs font-semibold hover:bg-[#F1EDE1]"
              >
                <PhoneCall className="h-4 w-4" />
                {t.callKvk}
              </a>
            </article>
          )}

          {/* Non-crop / Healthy photo feedback when no disease candidates returned */}
          {!topCandidate && result.image_feedback && (
            <article
              className={`rounded-2xl border p-4 space-y-1.5 ${
                result.image_status === "healthy_crop"
                  ? "border-[#477A65]/30 bg-[#E2EFE9] text-[#1E3F31]"
                  : "border-[#C65D36]/40 bg-[#FCE8E0] text-[#6D2812]"
              }`}
            >
              <div className="text-sm font-bold">
                {result.image_status === "not_a_crop_image"
                  ? lang === "mr"
                    ? "हा पिकाचा किंवा पानाचा फोटो दिसत नाही"
                    : lang === "hi"
                    ? "यह फसल या पत्ती की फोटो नहीं लग रही है"
                    : "Not a crop or leaf photo"
                  : lang === "mr"
                  ? "पीक निरोगी दिसत आहे"
                  : lang === "hi"
                  ? "फसल स्वस्थ दिख रही है"
                  : "Crop looks healthy"}
              </div>
              <p className="text-xs leading-relaxed">{result.image_feedback}</p>
            </article>
          )}

          {/* Hero Diagnosis Card */}
          {topCandidate && (
            <section aria-labelledby="hero-diagnosis-heading" className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-[#495238]">{t.resultsTitle}</span>
                <span className="font-mono text-xs text-[#495238]">
                  {result.scan_mode === "gemini_vision" ? t.modeGemini : t.modeDet}
                </span>
              </div>

              <article
                className={`rounded-3xl p-5 sm:p-6 space-y-4 ${
                  topCandidate.confidence_level === "low"
                    ? "bg-[#F1EDE1] border-2 border-[#C65D36] text-[#1F2414]"
                    : "bg-[#556B2F] text-white"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E2EFE9] text-[#1E3F31] px-3 py-1 font-mono text-xs font-semibold tabular-nums">
                    <Bug className="h-3.5 w-3.5" />
                    {t.topMatch} · {Math.round(topCandidate.confidence_score * 100)}%
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E2EFE9] text-[#1E3F31] px-3 py-1 text-xs font-semibold">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {t.verifiedGuide}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h2
                    id="hero-diagnosis-heading"
                    className={`text-2xl sm:text-3xl font-bold tracking-tight ${
                      topCandidate.confidence_level === "low" ? "text-[#1F2414]" : "text-white"
                    }`}
                  >
                    {topCandidate.names[lang] ?? topCandidate.names.en}
                  </h2>
                  {topCandidate.matched_symptoms.length > 0 && (
                    <p
                      className={`text-sm ${
                        topCandidate.confidence_level === "low" ? "text-[#495238]" : "text-white/90"
                      }`}
                    >
                      <span className="font-semibold">{t.matchedLabel}</span>{" "}
                      {topCandidate.matched_symptoms.map((s) => localizeDiseaseText(s, lang)).join(", ")}
                    </p>
                  )}
                  {topCandidate.do_not_prescribe_dosage_via_ai && (
                    <p
                      className={`text-xs flex items-center gap-1.5 ${
                        topCandidate.confidence_level === "low" ? "text-[#556B2F]" : "text-[#F4B400]"
                      }`}
                    >
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {lang === "mr"
                          ? `फवारणीचे प्रमाण केवळ ${topCandidate.source} नुसारच घ्या`
                          : lang === "hi"
                          ? `दवा की मात्रा केवल ${topCandidate.source} के अनुसार ही लें`
                          : `Dosages strictly from ${topCandidate.source}`}
                      </span>
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      speakDiagnosis(
                        `${topCandidate.names[lang] ?? topCandidate.names.en}. ${topCandidate.treatment_steps
                          .map((step) => localizeDiseaseText(step, lang))
                          .join(". ")}`
                      )
                    }
                    className={`flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-full text-sm font-semibold transition-colors ${
                      topCandidate.confidence_level === "low"
                        ? "bg-[#556B2F] text-white hover:bg-[#354414]"
                        : "bg-white text-[#556B2F] hover:bg-[#F1EDE1]"
                    }`}
                  >
                    {speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    <span>{speaking ? t.stopAudio : t.listen}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void shareDiagnosis()}
                    className={`inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 rounded-full border text-sm font-semibold transition-colors ${
                      topCandidate.confidence_level === "low"
                        ? "border-[#C9C4B0] bg-white text-[#556B2F] hover:bg-[#EAD9B5]"
                        : "border-white/30 text-white hover:bg-white/10"
                    }`}
                  >
                    <Share2 className="h-4 w-4" />
                    <span>
                      {shareDone
                        ? lang === "mr"
                          ? "कॉपी झाले"
                          : lang === "hi"
                          ? "कॉपी हो गया"
                          : "Copied"
                        : lang === "mr"
                        ? "शेअर करा"
                        : lang === "hi"
                        ? "शेयर करें"
                        : "Share"}
                    </span>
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
                    className={`inline-flex items-center justify-center min-h-[48px] px-5 rounded-full border text-sm font-semibold transition-colors ${
                      topCandidate.confidence_level === "low"
                        ? "border-[#C9C4B0] bg-white text-[#556B2F] hover:bg-[#EAD9B5]"
                        : "border-white/30 text-white hover:bg-white/10"
                    }`}
                  >
                    {t.whyThis}
                  </button>
                </div>
              </article>
            </section>
          )}

          {/* Verified ICAR/MPKV Treatment Checklist */}
          {topCandidate && topCandidate.treatment_steps.length > 0 && (
            <section aria-labelledby="treatment-checklist-heading" className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h3 id="treatment-checklist-heading" className="text-base font-bold text-[#1F2414]">
                  {t.treatmentTitle}
                </h3>
                <span className="whitespace-nowrap shrink-0 rounded-full bg-[#EAD9B5] px-2.5 py-0.5 font-mono text-xs text-[#495238] tabular-nums">
                  {topCandidate.treatment_steps.length} {t.stepsLabel}
                </span>
              </div>

              <div className="rounded-2xl bg-white border border-[#C9C4B0] divide-y divide-[#C9C4B0]">
                {topCandidate.treatment_steps.map((step, i) => {
                  const done = !!checkedSteps[i];
                  return (
                    <div key={i} className="p-3.5 sm:p-4 flex items-start gap-3">
                      <button
                        type="button"
                        aria-pressed={done}
                        aria-label={localizeDiseaseText(step, lang)}
                        onClick={() => setCheckedSteps((prev) => ({ ...prev, [i]: !prev[i] }))}
                        className="min-w-[44px] min-h-[44px] -m-1.5 flex items-center justify-center shrink-0"
                      >
                        <span
                          className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-colors ${
                            done
                              ? "bg-[#556B2F] border-[#556B2F] text-white"
                              : "border-[#556B2F] bg-white text-transparent"
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </span>
                      </button>
                      <p
                        className={`text-sm font-medium leading-relaxed pt-1 ${
                          done ? "line-through text-[#495238]" : "text-[#1F2414]"
                        }`}
                      >
                        {localizeDiseaseText(step, lang)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Interactive Follow-up Questions */}
          {result.follow_up_questions.length > 0 && (
            <div className="rounded-2xl border border-[#C9C4B0] bg-[#F1EDE1] p-4 text-xs text-[#1F2414] space-y-2.5">
              <div className="font-bold text-sm">{t.followUpTitle}</div>
              <div className="space-y-2">
                {result.follow_up_questions.map((q, idx) => {
                  const checked = !!confirmedFollowUps[idx];
                  return (
                    <label key={idx} className="flex items-start gap-2.5 cursor-pointer text-[#495238]">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setConfirmedFollowUps((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className="mt-0.5 h-4 w-4 rounded border-[#556B2F] text-[#556B2F] focus:ring-[#556B2F]"
                      />
                      <span className={checked ? "font-semibold text-[#1F2414]" : ""}>
                        {localizeDiseaseText(q, lang)}
                      </span>
                    </label>
                  );
                })}
              </div>
              {Object.values(confirmedFollowUps).some(Boolean) && (
                <button
                  type="button"
                  onClick={handleFollowUpRescan}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 min-h-[40px] rounded-full bg-[#556B2F] px-4 text-xs font-semibold text-white hover:bg-[#354414]"
                >
                  <Search className="h-3.5 w-3.5" />
                  {lang === "mr"
                    ? "पुन्हा तपासा"
                    : lang === "hi"
                    ? "फिर से जांचें"
                    : "Re-evaluate"}
                </button>
              )}
            </div>
          )}

          {/* Secondary Candidates */}
          {secondaryCandidates.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-bold text-[#495238] px-1">{t.otherCandidates}</h4>
              <div className="rounded-2xl bg-white border border-[#C9C4B0] divide-y divide-[#C9C4B0]">
                {secondaryCandidates.map((cand) => (
                  <div key={cand.disease_id} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-[#1F2414]">
                        {cand.names[lang] ?? cand.names.en}
                      </span>
                      <span className="rounded-full bg-[#F1EDE1] border border-[#C9C4B0] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#556B2F] tabular-nums">
                        {cand.confidence_level === "low"
                          ? lang === "mr"
                            ? "कमी"
                            : lang === "hi"
                            ? "कम"
                            : "low"
                          : cand.confidence_level === "medium"
                          ? lang === "mr"
                            ? "मध्यम"
                            : lang === "hi"
                            ? "मध्यम"
                            : "medium"
                          : lang === "mr"
                          ? "उच्च"
                          : lang === "hi"
                          ? "उच्च"
                          : "high"}{" "}
                        ({Math.round(cand.confidence_score * 100)}%)
                      </span>
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-xs text-[#495238]">
                      {cand.treatment_steps.map((s, idx) => (
                        <li key={idx}>{localizeDiseaseText(s, lang)}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div ref={trustRef}>
            <TrustPanel trust={result.trust} lang={lang} open={trustOpen} onOpenChange={setTrustOpen} />
          </div>
        </div>
      )}
    </div>
  );
}
