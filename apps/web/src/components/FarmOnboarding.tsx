"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MapPin,
  Navigation,
  Ruler,
  Sprout,
  X,
} from "lucide-react";
import { AREA_UNITS, CROPS, DISTRICTS } from "@/lib/reference";
import type { AreaUnit, CropId, DistrictId, FarmOnboardingInput, Lang } from "@/lib/types";

interface Props {
  lang: Lang;
  initial?: FarmOnboardingInput | null;
  loading: boolean;
  error: string | null;
  onSubmit: (input: FarmOnboardingInput) => void;
  onCancel?: () => void;
}

const LABELS: Record<Lang, Record<string, string>> = {
  en: {
    stepOf: "Step",
    of: "of",
    step1Title: "Where is your farm?",
    step1Sub: "Select your district, taluka, and optional village or GPS.",
    step2Title: "What did you plant?",
    step2Sub: "Select your crop, sowing date, and cultivated land area.",
    step3Title: "Confirm your farm details",
    step3Sub: "Everything on Today, Inputs, and Mandi will be tailored to this.",
    district: "District",
    taluka: "Taluka",
    location: "GPS or Village (optional)",
    gpsBtn: "Auto-Detect GPS",
    gpsDetecting: "Detecting GPS...",
    gpsLocked: "GPS active",
    talukaCenter: "Using taluka center",
    villagePlaceholder: "Village / Shivar name (optional)",
    crop: "Planted Crop",
    sowing: "Sowing / Planting Date (optional)",
    area: "Cultivated Land Area",
    next: "Next",
    back: "Back",
    cancel: "Cancel",
    submit: "Open My Farm Dashboard",
    submitting: "Preparing Your Farm...",
    areaErr: "Please enter a cultivated area greater than 0.",
    notSet: "Not entered (uses initial stage)",
  },
  mr: {
    stepOf: "पायरी",
    of: "/",
    step1Title: "तुमचे शेत कुठे आहे?",
    step1Sub: "जिल्हा, तालुका व ऐच्छिक गाव किंवा GPS निवडा.",
    step2Title: "तुम्ही कोणते पीक लावले आहे?",
    step2Sub: "पीक, लागवड तारीख आणि लागवड क्षेत्र भरा.",
    step3Title: "शेताची माहिती तपासा",
    step3Sub: "आजचे निर्णय, खत व मंडी सल्ला यावरून दिला जाईल.",
    district: "जिल्हा",
    taluka: "तालुका",
    location: "GPS किंवा गावाचे नाव (ऐच्छिक)",
    gpsBtn: "GPS ने ठिकाण शोधा",
    gpsDetecting: "GPS शोधत आहे...",
    gpsLocked: "GPS जोडले गेले",
    talukaCenter: "तालुका केंद्र वापरले जाईल",
    villagePlaceholder: "गाव / शिवार नाव (ऐच्छिक)",
    crop: "लावलेले पीक",
    sowing: "लागवड तारीख (ऐच्छिक)",
    area: "लागवड क्षेत्र",
    next: "पुढे",
    back: "मागे",
    cancel: "रद्द करा",
    submit: "माझा डॅशबोर्ड उघडा",
    submitting: "माहिती तयार होत आहे...",
    areaErr: "कृपया ० पेक्षा जास्त क्षेत्रफळ भरा.",
    notSet: "दिलेली नाही (सुरुवातीची अवस्था)",
  },
  hi: {
    stepOf: "चरण",
    of: "/",
    step1Title: "आपका खेत कहाँ है?",
    step1Sub: "जिला, तहसील और वैकल्पिक गाँव या GPS चुनें।",
    step2Title: "आपने कौन सी फसल लगाई है?",
    step2Sub: "फसल, बुवाई की तारीख और खेती का क्षेत्रफल दर्ज करें।",
    step3Title: "अपने खेत की जानकारी जांचें",
    step3Sub: "आज की सलाह, खाद और मंडी जानकारी इसी के अनुसार दिखेगी।",
    district: "जिला",
    taluka: "तहसील",
    location: "GPS या गाँव का नाम (वैकल्पिक)",
    gpsBtn: "GPS से स्थान पता करें",
    gpsDetecting: "GPS खोज रहे हैं...",
    gpsLocked: "GPS सक्रिय",
    talukaCenter: "तहसील केंद्र का उपयोग होगा",
    villagePlaceholder: "गाँव / क्षेत्र का नाम (वैकल्पिक)",
    crop: "लगाई गई फसल",
    sowing: "बुवाई / रोपाई की तारीख (वैकल्पिक)",
    area: "खेती का क्षेत्रफल",
    next: "आगे",
    back: "पीछे",
    cancel: "रद्द करें",
    submit: "मेरा डैशबोर्ड खोलें",
    submitting: "जानकारी तैयार हो रही है...",
    areaErr: "कृपया 0 से अधिक क्षेत्रफल दर्ज करें।",
    notSet: "दर्ज नहीं (प्रारंभिक अवस्था)",
  },
};

export function FarmOnboarding({ lang, initial, loading, error, onSubmit, onCancel }: Props) {
  const t = LABELS[lang];
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [district, setDistrict] = useState<DistrictId>(initial?.district ?? "nashik");
  const [taluka, setTaluka] = useState<string>(initial?.taluka ?? DISTRICTS.nashik.talukas[1].id);
  const [cropId, setCropId] = useState<CropId>(initial?.crop_id ?? "onion");
  const [sowingDate, setSowingDate] = useState<string>(initial?.sowing_date ?? "");
  const [areaValue, setAreaValue] = useState<string>(String(initial?.area_value ?? 2));
  const [areaUnit, setAreaUnit] = useState<AreaUnit>(initial?.area_unit ?? "acre");
  const [villageName, setVillageName] = useState<string>(initial?.village_name ?? "");
  const [coords, setCoords] = useState<{ lat: number; lon: number; source: "gps" | "manual" } | null>(
    initial?.location_source === "gps" && initial?.latitude && initial?.longitude
      ? { lat: initial.latitude, lon: initial.longitude, source: "gps" }
      : null
  );
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [areaError, setAreaError] = useState<string | null>(null);

  const handleDistrictChange = (nextDistrict: DistrictId) => {
    if (nextDistrict !== district) {
      setVillageName("");
    }
    setDistrict(nextDistrict);
    const firstTaluka = DISTRICTS[nextDistrict].talukas[0].id;
    setTaluka(firstTaluka);
    setCropId(DISTRICTS[nextDistrict].famousCrop);
    setCoords(null);
  };

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setGpsError(t.talukaCenter);
      return;
    }
    setGpsLoading(true);
    setGpsError(null);
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      setGpsError(t.talukaCenter);
      setGpsLoading(false);
    }, 9000);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lon: Number(pos.coords.longitude.toFixed(5)),
          source: "gps",
        });
        setGpsLoading(false);
      },
      (err) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        setGpsError(`GPS: ${err.message}.`);
        setGpsLoading(false);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  };

  const numericArea = Number(areaValue) || 0;
  const unitFactor = AREA_UNITS.find((u) => u.id === areaUnit)?.toAcres ?? 1;
  const previewAcres = numericArea * unitFactor;
  const previewHectares = previewAcres * 0.40468564;

  const selectedTalukaObj =
    DISTRICTS[district].talukas.find((tk) => tk.id === taluka) ?? DISTRICTS[district].talukas[0];

  const handleNext = () => {
    if (step === 2 && numericArea <= 0) {
      setAreaError(t.areaErr);
      return;
    }
    setAreaError(null);
    setStep((s) => (s === 1 ? 2 : 3));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (numericArea <= 0) {
      setAreaError(t.areaErr);
      setStep(2);
      return;
    }
    onSubmit({
      district,
      taluka,
      crop_id: cropId,
      sowing_date: sowingDate || null,
      area_value: numericArea,
      area_unit: areaUnit,
      latitude: coords ? coords.lat : selectedTalukaObj.lat,
      longitude: coords ? coords.lon : selectedTalukaObj.lon,
      location_source: coords?.source ?? "manual",
      village_name: villageName.trim() || null,
    });
  };

  const stepTitle = step === 1 ? t.step1Title : step === 2 ? t.step2Title : t.step3Title;
  const stepSub = step === 1 ? t.step1Sub : step === 2 ? t.step2Sub : t.step3Sub;

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-xl rounded-3xl border border-[#C9C4B0] bg-white p-5 sm:p-6 space-y-6"
    >
      {/* Progress Header */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-[#F1EDE1] border border-[#C9C4B0] px-3 py-1 font-mono text-xs font-semibold text-[#556B2F] tabular-nums">
            {t.stepOf} {step} {t.of} 3
          </span>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              {[1, 2, 3].map((s) => (
                <span
                  key={s}
                  className={`h-2 rounded-full transition-all ${
                    s <= step ? "w-7 bg-[#556B2F]" : "w-3 bg-[#DAD4BE]"
                  }`}
                />
              ))}
            </div>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="ml-1 inline-flex items-center gap-1 rounded-full border border-[#C9C4B0] bg-[#F1EDE1] px-2.5 py-1 text-xs font-semibold text-[#495238] hover:bg-[#EAD9B5]"
              >
                <X className="h-3.5 w-3.5" />
                {t.cancel}
              </button>
            )}
          </div>
        </div>
        <h2 className="font-display text-2xl font-bold text-[#1F2414]">{stepTitle}</h2>
        <p className="text-sm text-[#495238]">{stepSub}</p>
      </div>

      {/* STEP 1: Location */}
      {step === 1 && (
        <div className="space-y-5">
          <div>
            <label className="block text-sm font-semibold text-[#1F2414] mb-2">{t.district}</label>
            <div className="grid grid-cols-3 gap-2.5">
              {(Object.keys(DISTRICTS) as DistrictId[]).map((dId) => (
                <button
                  key={dId}
                  type="button"
                  onClick={() => handleDistrictChange(dId)}
                  aria-pressed={district === dId}
                  className={`min-h-[48px] rounded-full border px-3 py-2.5 text-sm font-semibold transition-colors ${
                    district === dId
                      ? "border-[#556B2F] bg-[#556B2F] text-white"
                      : "border-[#C9C4B0] bg-[#F1EDE1] text-[#1F2414] hover:bg-[#EAD9B5]"
                  }`}
                >
                  {DISTRICTS[dId].names[lang]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="taluka-select" className="block text-sm font-semibold text-[#1F2414] mb-1.5">
              {t.taluka}
            </label>
            <select
              id="taluka-select"
              value={taluka}
              onChange={(e) => {
                setTaluka(e.target.value);
                setCoords(null);
              }}
              className="min-h-[48px] w-full rounded-2xl border border-[#C9C4B0] bg-[#F1EDE1] px-4 py-2.5 text-sm font-medium text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
            >
              {DISTRICTS[district].talukas.map((tk) => (
                <option key={tk.id} value={tk.id}>
                  {tk.names[lang]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            <label className="flex items-center gap-1.5 text-sm font-semibold text-[#1F2414]">
              <MapPin className="h-4 w-4 text-[#556B2F]" />
              {t.location}
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDetectGps}
                disabled={gpsLoading}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full border border-[#556B2F] bg-[#F1EDE1] px-4 py-2.5 text-xs font-semibold text-[#556B2F] hover:bg-[#EAD9B5] disabled:opacity-60 transition-colors"
              >
                {gpsLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
                {gpsLoading ? t.gpsDetecting : t.gpsBtn}
              </button>
              <span className="rounded-full bg-[#E2EFE9] text-[#1E3F31] px-3 py-1 text-xs font-semibold">
                {coords ? t.gpsLocked : t.talukaCenter}
              </span>
            </div>
            <input
              type="text"
              value={villageName}
              onChange={(e) => setVillageName(e.target.value)}
              placeholder={t.villagePlaceholder}
              className="min-h-[48px] w-full rounded-2xl border border-[#C9C4B0] bg-[#F1EDE1] px-4 py-2.5 text-sm text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
            />
            {gpsError && (
              <p className="rounded-xl border border-[#C65D36]/30 bg-[#FCE8E0] px-3 py-2 text-xs font-medium text-[#6D2812]">
                {gpsError}
              </p>
            )}
          </div>
        </div>
      )}

      {/* STEP 2: Crop & Area */}
      {step === 2 && (
        <div className="space-y-5">
          <div className="space-y-2.5">
            <label className="block text-sm font-semibold text-[#1F2414]">{t.crop}</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(Object.keys(CROPS) as CropId[]).map((cId) => (
                <button
                  key={cId}
                  type="button"
                  onClick={() => setCropId(cId)}
                  aria-pressed={cropId === cId}
                  className={`min-h-[68px] flex flex-col items-start justify-center rounded-2xl border p-3.5 text-left transition-colors ${
                    cropId === cId
                      ? "border-[#556B2F] bg-[#556B2F] text-white"
                      : "border-[#C9C4B0] bg-[#F1EDE1] text-[#1F2414] hover:bg-[#EAD9B5]"
                  }`}
                >
                  <span className="flex items-center gap-1.5 font-semibold text-sm">
                    <Sprout className={`h-4 w-4 ${cropId === cId ? "text-[#F4B400]" : "text-[#556B2F]"}`} />
                    {CROPS[cId].names[lang]}
                  </span>
                  <span className={`mt-1 text-[11px] ${cropId === cId ? "text-white/80" : "text-[#495238]"}`}>
                    {CROPS[cId].districtHint[lang]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="sowing-date" className="block text-sm font-semibold text-[#1F2414] mb-1.5">
              {t.sowing}
            </label>
            <input
              id="sowing-date"
              type="date"
              value={sowingDate}
              onChange={(e) => setSowingDate(e.target.value)}
              className="min-h-[48px] w-full sm:w-64 rounded-2xl border border-[#C9C4B0] bg-[#F1EDE1] px-4 py-2 text-sm text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-sm font-semibold text-[#1F2414] mb-1.5">
              <Ruler className="h-4 w-4 text-[#556B2F]" />
              {t.area}
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={areaValue}
                onChange={(e) => {
                  setAreaValue(e.target.value);
                  setAreaError(null);
                }}
                className="min-h-[48px] w-full sm:w-40 rounded-2xl border border-[#C9C4B0] bg-[#F1EDE1] px-4 py-2.5 font-mono text-sm font-semibold text-[#1F2414] tabular-nums focus:border-[#556B2F] focus:bg-white focus:outline-none"
              />
              <select
                value={areaUnit}
                onChange={(e) => setAreaUnit(e.target.value as AreaUnit)}
                className="min-h-[48px] flex-1 rounded-2xl border border-[#C9C4B0] bg-[#F1EDE1] px-4 py-2.5 text-sm font-medium text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
              >
                {AREA_UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.labels[lang]}
                  </option>
                ))}
              </select>
            </div>
            {numericArea > 0 && (
              <p className="mt-2 font-mono text-xs text-[#495238] tabular-nums">
                {previewAcres.toFixed(2)} {lang === "mr" ? "एकर" : lang === "hi" ? "एकड़" : "acres"} ·{" "}
                {previewHectares.toFixed(2)} {lang === "mr" ? "हेक्टर" : lang === "hi" ? "हेक्टेयर" : "ha"} ·{" "}
                {(previewAcres * 40).toFixed(0)} {lang === "mr" ? "गुंठे" : lang === "hi" ? "गुंठा" : "gunthas"}
              </p>
            )}
            {areaError && <p className="mt-1.5 text-xs font-medium text-[#C65D36]">{areaError}</p>}
          </div>
        </div>
      )}

      {/* STEP 3: Confirm */}
      {step === 3 && (
        <div className="rounded-2xl border border-[#C9C4B0] bg-[#F1EDE1] divide-y divide-[#C9C4B0] text-sm">
          <div className="p-4 flex items-center justify-between">
            <span className="text-[#495238]">{t.district} / {t.taluka}</span>
            <span className="font-semibold text-[#1F2414]">
              {selectedTalukaObj.names[lang]}, {DISTRICTS[district].names[lang]}
              {villageName.trim() ? ` (${villageName.trim()})` : ""}
            </span>
          </div>
          <div className="p-4 flex items-center justify-between">
            <span className="text-[#495238]">{t.crop}</span>
            <span className="font-semibold text-[#1F2414]">{CROPS[cropId].names[lang]}</span>
          </div>
          <div className="p-4 flex items-center justify-between">
            <span className="text-[#495238]">{t.sowing}</span>
            <span className="font-mono text-xs font-semibold text-[#1F2414] tabular-nums">
              {sowingDate || t.notSet}
            </span>
          </div>
          <div className="p-4 flex items-center justify-between">
            <span className="text-[#495238]">{t.area}</span>
            <span className="font-mono font-semibold text-[#1F2414] tabular-nums">
              {previewAcres.toFixed(2)} {lang === "mr" ? "एकर" : lang === "hi" ? "एकड़" : "acres"}
            </span>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-[#C65D36]/30 bg-[#FCE8E0] px-4 py-3 text-xs font-medium text-[#6D2812]">
          {error}
        </div>
      )}

      {/* Step Controls */}
      <div className="flex items-center gap-3">
        {step > 1 && (
          <button
            type="button"
            onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
            className="min-h-[52px] inline-flex items-center justify-center gap-1.5 rounded-full border border-[#C9C4B0] bg-[#F1EDE1] px-5 text-sm font-semibold text-[#1F2414] hover:bg-[#EAD9B5]"
          >
            <ArrowLeft className="h-4 w-4" />
            {t.back}
          </button>
        )}

        {step < 3 ? (
          <button
            key="next-step-btn"
            type="button"
            onClick={handleNext}
            className="flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 rounded-full bg-[#556B2F] px-5 text-sm font-semibold text-white hover:bg-[#354414] transition-colors"
          >
            {t.next}
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            key="submit-farm-btn"
            type="submit"
            disabled={loading}
            className="flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 rounded-full bg-[#556B2F] px-5 text-sm font-semibold text-white hover:bg-[#354414] disabled:opacity-60 transition-colors"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            {loading ? t.submitting : t.submit}
          </button>
        )}
      </div>
    </form>
  );
}
