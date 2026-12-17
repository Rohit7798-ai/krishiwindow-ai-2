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
  ShieldAlert,
  ShieldCheck,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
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
  const trustRef = useRef<HTMLDivElement | null>(null);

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
      setError("Could not process image. Please try another photo.");
    }
  };

  const runScan = async () => {
    if (!imageBase64 && selectedSymptoms.length === 0 && !symptomsText.trim()) {
      setError(t.emptyError);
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
          symptoms_text: symptomsText.trim() || null,
          selected_symptoms: selectedSymptoms,
          image_base64: imageBase64,
          image_mime_type: imageBase64 ? imageMimeType : null,
        }),
      });
      const data: DiseaseScanResponse = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to run disease scan.");
    } finally {
      setLoading(false);
    }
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
      <section className="rounded-2xl border border-[#CFC3CE] bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-base sm:text-lg font-bold text-[#1E1A1E]">
              <Camera className="h-4 w-4 text-[#260337]" />
              {t.title} ({farm.crop_names[lang]})
            </h3>
            <p className="mt-0.5 text-xs text-[#4C444D]">{t.subtitle}</p>
          </div>
          <a
            href={`tel:${farm.location.kvk.phone}`}
            className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-full bg-[#FAF1F7] border border-[#CFC3CE] px-3 py-1.5 font-mono text-xs font-medium text-[#260337] tabular-nums"
          >
            <PhoneCall className="h-3.5 w-3.5" />
            KVK: {farm.location.kvk.phone}
          </a>
        </div>

        <form onSubmit={handleScan} className="space-y-4">
          {/* Scanned Photo Strip or Upload Trigger */}
          {previewUrl ? (
            <div className="rounded-2xl bg-[#FAF1F7] border border-[#CFC3CE] p-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Crop preview"
                  className="w-12 h-12 rounded-xl object-cover border border-[#CFC3CE] shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1E1A1E] truncate">
                    {farm.crop_names[lang]}
                  </p>
                  <p className="font-mono text-xs text-[#4C444D]">{t.photoReady}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <label className="inline-flex cursor-pointer items-center gap-1.5 min-h-[40px] px-3 rounded-full bg-white border border-[#CFC3CE] text-xs font-semibold text-[#260337] hover:bg-[#F4ECF1]">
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
                  className="min-h-[40px] px-3 rounded-full text-xs font-semibold text-[#BA1A1A] hover:bg-[#FFDAD6]"
                >
                  {t.removePhoto}
                </button>
              </div>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center justify-center gap-2 min-h-[56px] rounded-2xl border-2 border-dashed border-[#CFC3CE] bg-[#FAF1F7] px-4 py-3 text-sm font-semibold text-[#260337] hover:bg-[#F4ECF1] transition-colors">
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
            <label className="block text-xs font-semibold text-[#4C444D] mb-2">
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
                        ? "border-[#260337] bg-[#260337] text-white"
                        : "border-[#CFC3CE] bg-[#FAF1F7] text-[#1E1A1E] hover:bg-[#F4ECF1]"
                    }`}
                  >
                    {symptom}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Free-text Notes */}
          <div>
            <label className="block text-xs font-semibold text-[#4C444D] mb-1.5">
              {t.notesLabel}
            </label>
            <textarea
              rows={2}
              value={symptomsText}
              onChange={(e) => setSymptomsText(e.target.value)}
              placeholder={t.notesPlaceholder}
              className="w-full rounded-xl border border-[#CFC3CE] bg-white px-3.5 py-2.5 text-sm text-[#1E1A1E] focus:border-[#260337] focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#BA1A1A]/30 bg-[#FFDAD6] px-3.5 py-2.5 text-xs font-medium text-[#93000A]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] rounded-full bg-[#260337] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#3D1A4D] disabled:opacity-60 transition-colors"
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
            <article className="rounded-2xl border border-[#B45309]/40 bg-[#FEF3C7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="h-5 w-5 shrink-0 text-[#B45309] mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-[#78350F]">{t.kvkTitle}</div>
                  <p className="mt-0.5 text-xs text-[#78350F]">
                    {result.kvk_referral.name} ({result.kvk_referral.location}) ·{" "}
                    <span className="font-mono font-semibold">{result.kvk_referral.phone}</span>
                  </p>
                </div>
              </div>
              <a
                href={`tel:${result.kvk_referral.phone}`}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-full bg-white text-[#260337] border border-[#CFC3CE] text-xs font-semibold hover:bg-[#FAF1F7]"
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
                  ? "border-[#15803D]/30 bg-[#DCFCE7] text-[#14532D]"
                  : "border-[#B45309]/40 bg-[#FEF3C7] text-[#78350F]"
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
                <span className="text-xs font-semibold text-[#4C444D]">{t.resultsTitle}</span>
                <span className="font-mono text-xs text-[#4C444D]">
                  {result.scan_mode === "gemini_vision" ? t.modeGemini : t.modeDet}
                </span>
              </div>

              <article
                className={`rounded-3xl p-5 sm:p-6 space-y-4 ${
                  topCandidate.confidence_level === "low"
                    ? "bg-[#FAF1F7] border-2 border-[#B45309] text-[#1E1A1E]"
                    : "bg-[#260337] text-white"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] text-[#14532D] px-3 py-1 font-mono text-xs font-semibold tabular-nums">
                    <Bug className="h-3.5 w-3.5" />
                    {t.topMatch} · {Math.round(topCandidate.confidence_score * 100)}%
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] text-[#14532D] px-3 py-1 text-xs font-semibold">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {t.verifiedGuide}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h2
                    id="hero-diagnosis-heading"
                    className={`text-2xl sm:text-3xl font-bold tracking-tight ${
                      topCandidate.confidence_level === "low" ? "text-[#1E1A1E]" : "text-white"
                    }`}
                  >
                    {topCandidate.names[lang] ?? topCandidate.names.en}
                  </h2>
                  {topCandidate.matched_symptoms.length > 0 && (
                    <p
                      className={`text-sm ${
                        topCandidate.confidence_level === "low" ? "text-[#4C444D]" : "text-white/90"
                      }`}
                    >
                      <span className="font-semibold">{t.matchedLabel}</span>{" "}
                      {topCandidate.matched_symptoms.join(", ")}
                    </p>
                  )}
                  {topCandidate.do_not_prescribe_dosage_via_ai && (
                    <p
                      className={`text-xs flex items-center gap-1.5 ${
                        topCandidate.confidence_level === "low" ? "text-[#166534]" : "text-[#86EFAC]"
                      }`}
                    >
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>Dosages strictly from {topCandidate.source}</span>
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      speakDiagnosis(
                        `${topCandidate.names[lang] ?? topCandidate.names.en}. ${topCandidate.treatment_steps.join(". ")}`
                      )
                    }
                    className={`flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-full text-sm font-semibold transition-colors ${
                      topCandidate.confidence_level === "low"
                        ? "bg-[#260337] text-white hover:bg-[#3D1A4D]"
                        : "bg-white text-[#260337] hover:bg-[#FAF1F7]"
                    }`}
                  >
                    {speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    <span>{speaking ? t.stopAudio : t.listen}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTrustOpen(true);
                      trustRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}
                    className={`inline-flex items-center justify-center min-h-[48px] px-5 rounded-full border text-sm font-semibold transition-colors ${
                      topCandidate.confidence_level === "low"
                        ? "border-[#CFC3CE] bg-white text-[#260337] hover:bg-[#F4ECF1]"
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
                <h3 id="treatment-checklist-heading" className="text-base font-bold text-[#1E1A1E]">
                  {t.treatmentTitle}
                </h3>
                <span className="rounded-full bg-[#F4ECF1] px-2.5 py-0.5 font-mono text-xs text-[#4C444D] tabular-nums">
                  {topCandidate.treatment_steps.length} {t.stepsLabel}
                </span>
              </div>

              <div className="rounded-2xl bg-white border border-[#CFC3CE] divide-y divide-[#CFC3CE]">
                {topCandidate.treatment_steps.map((step, i) => {
                  const done = !!checkedSteps[i];
                  return (
                    <div key={i} className="p-3.5 sm:p-4 flex items-start gap-3">
                      <button
                        type="button"
                        aria-pressed={done}
                        aria-label={step}
                        onClick={() => setCheckedSteps((prev) => ({ ...prev, [i]: !prev[i] }))}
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
                      <p
                        className={`text-sm font-medium leading-relaxed pt-1 ${
                          done ? "line-through text-[#4C444D]" : "text-[#1E1A1E]"
                        }`}
                      >
                        {step}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Follow-up Questions */}
          {result.follow_up_questions.length > 0 && (
            <div className="rounded-2xl border border-[#CFC3CE] bg-[#FAF1F7] p-4 text-xs text-[#1E1A1E]">
              <div className="font-bold text-sm mb-1.5">{t.followUpTitle}</div>
              <ul className="list-disc pl-4 space-y-1 text-[#4C444D]">
                {result.follow_up_questions.map((q, idx) => (
                  <li key={idx}>{q}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Secondary Candidates */}
          {secondaryCandidates.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-bold text-[#4C444D] px-1">{t.otherCandidates}</h4>
              <div className="rounded-2xl bg-white border border-[#CFC3CE] divide-y divide-[#CFC3CE]">
                {secondaryCandidates.map((cand) => (
                  <div key={cand.disease_id} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-[#1E1A1E]">
                        {cand.names[lang] ?? cand.names.en}
                      </span>
                      <span className="rounded-full bg-[#FAF1F7] border border-[#CFC3CE] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#260337] tabular-nums">
                        {cand.confidence_level} ({Math.round(cand.confidence_score * 100)}%)
                      </span>
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-xs text-[#4C444D]">
                      {cand.treatment_steps.map((s, idx) => (
                        <li key={idx}>{s}</li>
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
