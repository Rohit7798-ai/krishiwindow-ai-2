"use client";

import { useState } from "react";
import { ArrowRight, MessageCircle, Mic, RefreshCw, Send, Volume2, Loader2 } from "lucide-react";
import type { FarmContextResponse, Lang, VoiceSynthesizeResponse, WhatsAppReplyResponse } from "@/lib/types";
import { fetchWithRetry } from "@/lib/network";
import { TrustPanel } from "./TrustPanel";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const SPEECH_LANG_MAP: Record<Lang, string> = {
  mr: "mr-IN",
  hi: "hi-IN",
  en: "en-IN",
};

const QUICK_QUERIES: Record<Lang, string[]> = {
  mr: ["कांदा भाव काय आहे?", "पानावर करपा/रोग दिसत आहे", "खत मात्रा किती द्यावी?", "फवारणीसाठी हवामान कसे आहे?"],
  hi: ["मंडी भाव क्या है?", "पत्ती पर रोग दिख रहा है", "खाद की मात्रा कितनी दें?", "मौसम और छिड़काव कैसा है?"],
  en: ["What is the best mandi price?", "Seeing spots or wilt on leaves", "What is the fertilizer dose?", "Is weather safe for spraying?"],
};

const LABELS: Record<Lang, Record<string, string>> = {
  en: {
    title: "WhatsApp & Marathi Voice Assistant",
    subtitlePrefix: "Speak in Marathi/Hindi/English or test the WhatsApp bot for",
    inConnector: "in",
    listening: "Listening...",
    speak: "Speak",
    placeholder: "Type or speak your question...",
    send: "Send",
    intent: "Intent:",
    speaking: "Speaking...",
    listen: "Listen",
    kvkEscalation: "KVK Escalation:",
  },
  mr: {
    title: "व्हॉट्सॲप व मराठी आवाज सहाय्यक",
    subtitlePrefix: "मराठी/हिंदी/इंग्रजीत बोला किंवा व्हॉट्सॲप सहाय्यक तपासा:",
    inConnector: "—",
    listening: "ऐकत आहे...",
    speak: "बोला",
    placeholder: "तुमचा प्रश्न टाइप करा किंवा बोला...",
    send: "पाठवा",
    intent: "विषय:",
    speaking: "वाचत आहे...",
    listen: "ऐका",
    kvkEscalation: "KVK संपर्क:",
    micUnsupported: "या डिव्हाइसवर आवाज ओळख उपलब्ध नाही. कृपया टाइप करा किंवा खालील प्रश्न निवडा.",
    micFailed: "आवाज ऐकू आला नाही. कृपया मायक्रोफोन तपासा किंवा प्रश्न टाइप करा.",
    retry: "पुन्हा प्रयत्न करा",
  },
  hi: {
    title: "व्हाट्सऐप व हिंदी/मराठी वॉइस सहायक",
    subtitlePrefix: "मराठी/हिंदी/अंग्रेज़ी में बोलें या व्हाट्सऐप सहायक जांचें:",
    inConnector: "—",
    listening: "सुन रहा है...",
    speak: "बोलें",
    placeholder: "अपना सवाल लिखें या बोलें...",
    send: "भेजें",
    intent: "विषय:",
    speaking: "बोल रहा है...",
    listen: "सुनें",
    kvkEscalation: "KVK संपर्क:",
    micUnsupported: "इस डिवाइस पर वॉइस पहचान उपलब्ध नहीं है। कृपया टाइप करें या नीचे से सवाल चुनें।",
    micFailed: "आवाज़ सुनाई नहीं दी। कृपया माइक्रोफ़ोन जांचें या सवाल लिखें।",
    retry: "फिर कोशिश करें",
  },
};

interface Props {
  lang: Lang;
  farm: FarmContextResponse;
  onNavigateTab?: (tab: "overview" | "disease" | "inputs" | "mandi" | "diary" | "schemes") => void;
}

const INTENT_TAB_MAP: Record<string, { tab: "overview" | "disease" | "inputs" | "mandi"; labels: Record<Lang, string> }> = {
  mandi: { tab: "mandi", labels: { en: "Open Mandi Advisor", mr: "मंडी भाव उघडा", hi: "मंडी भाव खोलें" } },
  disease: { tab: "disease", labels: { en: "Open Disease Scanner", mr: "रोग स्कॅनर उघडा", hi: "रोग स्कैनर खोलें" } },
  fertilizer: { tab: "inputs", labels: { en: "Open Fertilizer & Inputs", mr: "खत व निविष्ठा उघडा", hi: "खाद व इनपुट खोलें" } },
  weather: { tab: "overview", labels: { en: "Open Today's Weather", mr: "आजचे हवामान पहा", hi: "आज का मौसम देखें" } },
};

export function ReachPanel({ lang, farm, onNavigateTab }: Props) {
  const t = LABELS[lang];
  const [queryText, setQueryText] = useState("");
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState<WhatsAppReplyResponse | null>(null);

  const handleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setError(t.micUnsupported ?? "Browser voice recognition is not supported on this device. Please type or tap a quick query.");
      return;
    }

    setError(null);
    setListening(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const recognition = new (SpeechRec as any)();
    recognition.lang = SPEECH_LANG_MAP[lang];
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript ?? "";
      setListening(false);
      if (transcript) {
        setQueryText(transcript);
        void handleSend(transcript, true);
      }
    };
    recognition.onerror = () => {
      setError(t.micFailed ?? "Could not capture voice. Please try again or type your message.");
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const speakText = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = SPEECH_LANG_MAP[lang];
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleSend = async (textToSend?: string, autoSpeak = false) => {
    const msg = (textToSend ?? queryText).trim();
    if (!msg) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWithRetry(`${API_BASE}/api/v1/whatsapp/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from_number: "+919876543210",
          district: farm.location.district,
          crop_id: farm.crop_id,
          lang,
          latitude: farm.location.latitude,
          longitude: farm.location.longitude,
          message_text: msg,
        }),
      });
      const data: WhatsAppReplyResponse = await res.json();
      setReply(data);
      if (autoSpeak) speakText(data.reply_text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reach WhatsApp/Voice API.");
    } finally {
      setLoading(false);
    }
  };

  const handleSpeakReply = async () => {
    if (!reply) return;
    setSpeaking(true);
    setError(null);
    try {
      const res = await fetchWithRetry(`${API_BASE}/api/v1/voice/synthesize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: reply.reply_text, lang }),
      });
      const data: VoiceSynthesizeResponse = await res.json();

      if (data.audio_base64) {
        const audio = new Audio(`data:${data.mime_type ?? "audio/wav"};base64,${data.audio_base64}`);
        audio.onended = () => setSpeaking(false);
        await audio.play();
        return;
      }

      if ("speechSynthesis" in window) {
        speakText(data.fallback_text);
      } else {
        setSpeaking(false);
      }
    } catch {
      setSpeaking(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Deep Aubergine WhatsApp & Marathi Voice Assistant Card */}
      <section className="rounded-2xl bg-[#556B2F] text-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="space-y-1">
            <h3 className="flex items-center gap-2 text-lg font-bold text-white">
              <MessageCircle className="h-5 w-5 text-[#F4B400] shrink-0" />
              <span>{t.title}</span>
            </h3>
            <p className="text-xs sm:text-sm text-white/85">
              {t.subtitlePrefix}{" "}
              <span className="font-semibold text-white">{farm.crop_names[lang]}</span> {t.inConnector}{" "}
              <span className="font-semibold text-white">{farm.location.district_names[lang]}</span>.
            </p>
          </div>
        </div>

        {/* Quick-Query Pills */}
        <div className="flex flex-wrap gap-2">
          {QUICK_QUERIES[lang].map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => {
                setQueryText(q);
                handleSend(q);
              }}
              className="min-h-[44px] rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-medium text-white hover:bg-white/20 active:scale-95 transition-all text-left"
            >
              {q}
            </button>
          ))}
        </div>

        {/* 48px Voice Mic + Input + Send */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleVoiceInput}
            disabled={listening}
            className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-full text-sm font-semibold active:scale-95 transition-all shrink-0 ${
              listening
                ? "bg-[#FCE8E0] text-[#6D2812] animate-pulse"
                : "bg-white text-[#556B2F] hover:bg-[#F1EDE1]"
            }`}
          >
            <Mic className="h-4 w-4" />
            <span>{listening ? t.listening : t.speak}</span>
          </button>

          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSend();
            }}
            placeholder={t.placeholder}
            className="min-h-[48px] flex-1 rounded-full border border-white/20 bg-white px-4 text-sm text-[#1F2414] placeholder:text-[#6E755B] focus:border-[#F4B400] focus:outline-none"
          />

          <button
            type="button"
            onClick={() => handleSend()}
            disabled={loading || !queryText.trim()}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-full bg-[#556B2F] text-sm font-semibold text-white hover:bg-[#1E3F31] disabled:opacity-50 active:scale-95 transition-all shrink-0"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>{t.send}</span>
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-[#FCE8E0] px-4 py-2.5 text-xs font-medium text-[#6D2812] flex items-center justify-between gap-2">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => handleSend()}
              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#6D2812]"
            >
              <RefreshCw className="h-3 w-3" />
              {t.retry ?? "Retry"}
            </button>
          </div>
        )}
      </section>

      {reply && (
        <section className="rounded-2xl border border-[#C9C4B0] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-full bg-[#F1EDE1] border border-[#C9C4B0] px-3 py-1 text-xs font-semibold text-[#556B2F]">
              {t.intent}{" "}
              {reply.intent === "mandi"
                ? lang === "mr"
                  ? "बाजारभाव"
                  : lang === "hi"
                  ? "मंडी भाव"
                  : "Mandi"
                : reply.intent === "disease"
                ? lang === "mr"
                  ? "रोग तपासणी"
                  : lang === "hi"
                  ? "रोग जांच"
                  : "Disease"
                : reply.intent === "fertilizer"
                ? lang === "mr"
                  ? "खत मात्रा"
                  : lang === "hi"
                  ? "खाद मात्रा"
                  : "Fertilizer"
                : reply.intent === "weather"
                ? lang === "mr"
                  ? "हवामान"
                  : lang === "hi"
                  ? "मौसम"
                  : "Weather"
                : reply.intent === "help"
                ? lang === "mr"
                  ? "मदत"
                  : lang === "hi"
                  ? "सहायता"
                  : "Help"
                : reply.intent}
            </span>
            <button
              type="button"
              onClick={handleSpeakReply}
              disabled={speaking}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-full bg-[#556B2F] text-xs sm:text-sm font-semibold text-white hover:bg-[#354414] disabled:opacity-60 active:scale-95 transition-transform"
            >
              <Volume2 className="h-4 w-4" />
              <span>{speaking ? t.speaking : t.listen}</span>
            </button>
          </div>

          <p className="text-sm sm:text-base text-[#1F2414] leading-relaxed">{reply.reply_text}</p>

          {onNavigateTab && INTENT_TAB_MAP[reply.intent] && (
            <button
              type="button"
              onClick={() => onNavigateTab(INTENT_TAB_MAP[reply.intent].tab)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-full bg-[#556B2F] text-white text-xs sm:text-sm font-semibold hover:bg-[#1E3F31] transition-colors"
            >
              <span>{INTENT_TAB_MAP[reply.intent].labels[lang]}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          <div className="rounded-xl bg-[#F1EDE1] border border-[#C9C4B0] px-3.5 py-2.5 text-xs text-[#495238] font-mono tabular-nums">
            <span className="font-sans font-semibold text-[#1F2414]">{t.kvkEscalation}</span>{" "}
            {reply.kvk_contact}
          </div>

          <TrustPanel trust={reply.trust} lang={lang} />
        </section>
      )}
    </div>
  );
}
