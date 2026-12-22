"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Loader2,
  MessageCircle,
  Mic,
  PhoneCall,
  Send,
  Sprout,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { fetchWithRetry } from "@/lib/network";
import type {
  ChatActionType,
  ChatTurnResponse,
  FarmContextResponse,
  Lang,
  VoiceSynthesizeResponse,
} from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const SPEECH_LANG_MAP: Record<Lang, string> = {
  mr: "mr-IN",
  hi: "hi-IN",
  en: "en-IN",
};

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  text: string;
  action?: ChatActionType;
  actionParams?: Record<string, unknown>;
  kvkContact?: string;
  intent?: string;
}

interface Props {
  lang: Lang;
  farm: FarmContextResponse;
  onExecuteAction: (action: ChatActionType, params: Record<string, unknown>) => void;
}

const UI_TEXT: Record<
  Lang,
  {
    fabLabel: string;
    title: string;
    welcome: string;
    placeholder: string;
    listen: string;
    listening: string;
    callKvk: string;
    openAction: string;
    autoSpeakOn: string;
    autoSpeakOff: string;
    micUnsupported: string;
    micFailed: string;
    defaultChips: string[];
  }
> = {
  mr: {
    fabLabel: "मदत / बोला",
    title: "स्मार्ट शेतकरी सहाय्यक",
    welcome:
      "नमस्कार! बोला किंवा टाइप करा — बाजारभाव, खत, रोग उपाय, खर्चाची नोंद किंवा कोणताही विभाग थेट आवाजाने उघडा.",
    placeholder: "तुमचा प्रश्न विचारा किंवा टाइप करा...",
    listen: "ऐका",
    listening: "ऐकत आहे...",
    callKvk: "KVK संपर्क",
    openAction: "विभाग उघडा",
    autoSpeakOn: "आवाज चालू",
    autoSpeakOff: "आवाज बंद",
    micUnsupported: "या ब्राउझरमध्ये आवाज ओळख उपलब्ध नाही. कृपया टाइप करा.",
    micFailed: "आवाज ऐकू आला नाही. कृपया पुन्हा बोला किंवा टाइप करा.",
    defaultChips: ["कांदा भाव काय आहे?", "फवारणी करू का?", "जांभळा करपा उपाय", "शेती नोंदवही उघडा"],
  },
  hi: {
    fabLabel: "मदद / बोलें",
    title: "स्मार्ट शेतकरी सहायक",
    welcome:
      "नमस्ते! बोलें या लिखें — मंडी भाव, खाद, रोग उपाय, खर्च दर्ज करना या कोई भी सेक्शन सीधे आवाज़ से खोलें।",
    placeholder: "अपना सवाल पूछें या लिखें...",
    listen: "सुनें",
    listening: "सुन रहा है...",
    callKvk: "KVK संपर्क",
    openAction: "सेक्शन खोलें",
    autoSpeakOn: "आवाज़ चालू",
    autoSpeakOff: "आवाज़ बंद",
    micUnsupported: "इस ब्राउज़र में वॉइस पहचान उपलब्ध नहीं है। कृपया लिखें।",
    micFailed: "आवाज़ सुनाई नहीं दी। कृपया फिर बोलें या लिखें।",
    defaultChips: ["मंडी भाव क्या है?", "छिड़काव करूं क्या?", "बैंगनी धब्बा उपाय", "खेत डायरी खोलें"],
  },
  en: {
    fabLabel: "Ask / Speak",
    title: "Smart Shetkari Assistant",
    welcome:
      "Namaste! Speak or type to check mandi prices, diseases, fertilizers, log expenses, or switch tabs hands-free.",
    placeholder: "Ask by voice or type your question...",
    listen: "Listen",
    listening: "Listening...",
    callKvk: "Call KVK",
    openAction: "Open section",
    autoSpeakOn: "Voice on",
    autoSpeakOff: "Muted",
    micUnsupported: "Voice input is not supported in this browser. Please type.",
    micFailed: "Could not capture voice. Please try again or type.",
    defaultChips: ["Best mandi price?", "Is spraying safe?", "Fertilizer dose?", "Open diary"],
  },
};

export function SpeakChatDrawer({ lang, farm, onExecuteAction }: Props) {
  const t = UI_TEXT[lang];
  const [open, setOpen] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [inputText, setInputText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [quickReplies, setQuickReplies] = useState<string[]>(t.defaultChips);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setQuickReplies(t.defaultChips);
  }, [lang, t.defaultChips]);

  useEffect(() => {
    if (open) {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [messages, open]);

  const speakText = async (text: string) => {
    if (typeof window === "undefined") return;
    try {
      const res = await fetch(`${API_BASE}/api/v1/voice/synthesize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.slice(0, 500), lang }),
      });
      if (res.ok) {
        const data: VoiceSynthesizeResponse = await res.json();
        if (data.audio_base64) {
          const audio = new Audio(`data:${data.mime_type ?? "audio/wav"};base64,${data.audio_base64}`);
          await audio.play();
          return;
        }
      }
    } catch {
      // fall back to browser speechSynthesis
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = SPEECH_LANG_MAP[lang];
      window.speechSynthesis.speak(utter);
    }
  };

  const sendMessage = async (overrideText?: string) => {
    const msgText = (overrideText ?? inputText).trim();
    if (!msgText || loading) return;

    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: "user", text: msgText };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputText("");
    setError(null);
    setLoading(true);

    try {
      const res = await fetchWithRetry(`${API_BASE}/api/v1/chat/turn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          district: farm.location.district,
          crop_id: farm.crop_id,
          lang,
          latitude: farm.location.latitude,
          longitude: farm.location.longitude,
          area_acres: farm.area.acres,
          days_after_sowing: farm.stage.days_after_sowing,
          message_text: msgText,
          history: nextHistory.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data: ChatTurnResponse = await res.json();
      const botMsg: ChatMsg = {
        id: `b-${Date.now()}`,
        role: "assistant",
        text: data.reply_text,
        action: data.action,
        actionParams: data.action_params,
        kvkContact: data.kvk_contact,
        intent: data.intent,
      };
      setMessages((prev) => [...prev, botMsg]);
      if (data.quick_replies?.length) setQuickReplies(data.quick_replies);

      if (data.action && data.action !== "none") {
        onExecuteAction(data.action, data.action_params ?? {});
      }
      if (autoSpeak) {
        void speakText(data.reply_text);
      }
    } catch {
      setError(
        lang === "mr"
          ? "सहाय्यकाशी संपर्क होऊ शकला नाही. कृपया पुन्हा प्रयत्न करा."
          : lang === "hi"
          ? "सहायक से संपर्क नहीं हो पाया। कृपया फिर कोशिश करें।"
          : "Could not reach assistant. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVoiceMic = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setError(t.micUnsupported);
      return;
    }

    setError(null);
    setListening(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SpeechRec as any)();
    rec.lang = SPEECH_LANG_MAP[lang];
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (ev: any) => {
      const transcript = ev?.results?.[0]?.[0]?.transcript ?? "";
      setListening(false);
      if (transcript) {
        void sendMessage(transcript);
      }
    };
    rec.onerror = () => {
      setListening(false);
      setError(t.micFailed);
    };
    rec.onend = () => setListening(false);
    rec.start();
  };

  return (
    <>
      {/* Floating Chatbot Icon Launcher (sits cleanly above 4-tab bottom bar) */}
      {!open && (
        <div className="fixed bottom-24 right-4 sm:bottom-6 sm:right-6 z-40 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={t.fabLabel}
            className="inline-flex items-center gap-2.5 group"
          >
            <span className="rounded-full border border-[#C9C4B0] bg-white px-3.5 py-2 text-xs font-bold text-[#1F2414] shadow-md group-hover:bg-[#F1EDE1] transition-colors">
              {t.fabLabel}
            </span>
            <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[#556B2F] text-white shadow-lg group-hover:bg-[#354414] active:scale-95 transition-all">
              <MessageCircle className="h-6 w-6" />
              <Mic className="h-3 w-3 absolute bottom-2.5 right-2.5 text-[#F4B400]" />
              <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#F7F4EC] bg-[#F4B400]" />
            </span>
          </button>
        </div>
      )}

      {/* Slide-Up Conversational Chat Drawer */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.title}
          className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-end bg-black/35 backdrop-blur-[1px]"
        >
          <div className="w-full sm:max-w-md sm:mr-6 sm:mb-6 h-[82vh] sm:h-[620px] sm:max-h-[88vh] rounded-t-3xl sm:rounded-3xl bg-[#F7F4EC] border border-[#C9C4B0] shadow-2xl flex flex-col overflow-hidden">
            {/* Drag Handle (mobile) */}
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
              <span className="h-1 w-10 rounded-full bg-[#C9C4B0]" />
            </div>

            {/* Header */}
            <header className="px-4 py-3 border-b border-[#C9C4B0] bg-[#F7F4EC] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#556B2F] text-white">
                  <Sprout className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-[#1F2414] truncate">{t.title}</h2>
                  <p className="text-[11px] font-medium text-[#495238] truncate">
                    {farm.crop_names[lang]} · {farm.location.taluka_names[lang]} · {farm.area.acres.toFixed(1)}{" "}
                    {lang === "mr" ? "एकर" : lang === "hi" ? "एकड़" : "acres"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setAutoSpeak((prev) => !prev)}
                  title={autoSpeak ? t.autoSpeakOn : t.autoSpeakOff}
                  aria-label={autoSpeak ? t.autoSpeakOn : t.autoSpeakOff}
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                    autoSpeak
                      ? "border-[#556B2F]/30 bg-[#E2EFE9] text-[#1E3F31]"
                      : "border-[#C9C4B0] bg-white text-[#495238]"
                  }`}
                >
                  {autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== "undefined" && "speechSynthesis" in window) {
                      window.speechSynthesis.cancel();
                    }
                    setOpen(false);
                  }}
                  aria-label="Close assistant"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#C9C4B0] bg-white text-[#1F2414] hover:bg-[#EAD9B5]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Message Thread */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-[#C9C4B0] bg-[#F1EDE1] px-4 py-3 text-sm text-[#1F2414] leading-relaxed">
                {t.welcome}
              </div>

              {messages.map((m) => (
                <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2.5 ${
                      m.role === "user"
                        ? "rounded-tr-sm bg-[#556B2F] text-white"
                        : "rounded-tl-sm border border-[#C9C4B0] bg-[#F1EDE1] text-[#1F2414]"
                    }`}
                  >
                    <p>{m.text}</p>
                    {m.role === "assistant" && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => void speakText(m.text)}
                          className="inline-flex items-center gap-1 rounded-full border border-[#C9C4B0] bg-white px-3 py-1 text-xs font-semibold text-[#1F2414] hover:bg-[#EAD9B5]"
                        >
                          <Volume2 className="h-3.5 w-3.5 text-[#556B2F]" />
                          {t.listen}
                        </button>
                        {m.action && m.action !== "none" && (
                          <button
                            type="button"
                            onClick={() => onExecuteAction(m.action!, m.actionParams ?? {})}
                            className="inline-flex items-center gap-1 rounded-full border border-[#556B2F] bg-white px-3 py-1 text-xs font-semibold text-[#556B2F] hover:bg-[#E2EFE9]"
                          >
                            {t.openAction}
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        )}
                        {m.intent === "disease" && (
                          <a
                            href={`tel:${farm.location.kvk.phone}`}
                            className="inline-flex items-center gap-1 rounded-full border border-[#C9C4B0] bg-white px-3 py-1 text-xs font-semibold text-[#6D2812]"
                          >
                            <PhoneCall className="h-3 w-3" />
                            {t.callKvk}
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl border border-[#C9C4B0] bg-[#F1EDE1] px-4 py-2.5 text-xs text-[#495238] inline-flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#556B2F]" />
                    <span>...</span>
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-[#C65D36]/30 bg-[#FCE8E0] px-3.5 py-2 text-xs font-medium text-[#6D2812]">
                  {error}
                </div>
              )}
            </div>

            {/* Quick-Reply Chips */}
            <div className="px-4 py-2 flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-t border-[#C9C4B0]/60 bg-[#F7F4EC]">
              {quickReplies.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => void sendMessage(chip)}
                  className="shrink-0 rounded-full bg-[#EAD9B5] px-3.5 py-1.5 text-xs font-semibold text-[#354414] hover:bg-[#DAD4BE] transition-colors"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Voice Mic + Text Input + Send */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="p-3 border-t border-[#C9C4B0] bg-white flex items-center gap-2"
            >
              <button
                type="button"
                onClick={handleVoiceMic}
                disabled={listening}
                aria-label={listening ? t.listening : t.fabLabel}
                className={`h-11 w-11 shrink-0 rounded-full flex items-center justify-center transition-all ${
                  listening
                    ? "bg-[#C65D36] text-white animate-pulse"
                    : "bg-[#556B2F] text-white hover:bg-[#354414]"
                }`}
              >
                <Mic className="h-5 w-5" />
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={listening ? t.listening : t.placeholder}
                className="h-11 flex-1 rounded-full border border-[#C9C4B0] bg-[#F1EDE1] px-4 text-sm text-[#1F2414] placeholder:text-[#6E755B] focus:border-[#556B2F] focus:bg-white focus:outline-none"
              />

              <button
                type="submit"
                disabled={loading || !inputText.trim()}
                aria-label="Send"
                className="h-11 w-11 shrink-0 rounded-full bg-[#556B2F] text-white flex items-center justify-center hover:bg-[#354414] disabled:opacity-45 transition-colors"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
