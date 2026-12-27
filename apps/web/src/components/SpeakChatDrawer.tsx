"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Loader2,
  MessageCircle,
  Mic,
  PhoneCall,
  Radio,
  Send,
  Sprout,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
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

const STOP_WORDS = ["थांब", "बंद कर", "रुक जाओ", "रुको", "बंद करो", "stop", "exit"];

const isUsableTranscript = (raw: string): boolean => {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (!/[\p{L}\p{N}]/u.test(trimmed)) return false;
  const edgeTrimmed = trimmed.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(trimmed) || /^\d{1,2}:\d{2}(:\d{2})?$/.test(edgeTrimmed)) {
    return false;
  }
  return true;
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
    tapToStop: string;
    transcribing: string;
    liveStart: string;
    liveActive: string;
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
      "नमस्कार! थेट बोला किंवा टाइप करा — बाजारभाव, खत, रोग उपाय, खर्चाची नोंद किंवा कोणताही विभाग आवाजाने नियंत्रित करा.",
    placeholder: "तुमचा प्रश्न विचारा किंवा टाइप करा...",
    listen: "ऐका",
    listening: "ऐकत आहे...",
    tapToStop: "रेकॉर्डिंग थांबवण्यासाठी टॅप करा...",
    transcribing: "आवाज ओळखत आहे...",
    liveStart: "थेट संवाद",
    liveActive: "थेट चालू",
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
      "नमस्ते! सीधे बात करें या लिखें — मंडी भाव, खाद, रोग उपाय, खर्च दर्ज करना या कोई भी सेक्शन आवाज़ से चलाएं।",
    placeholder: "अपना सवाल पूछें या लिखें...",
    listen: "सुनें",
    listening: "सुन रहा है...",
    tapToStop: "रिकॉर्डिंग रोकने के लिए टैप करें...",
    transcribing: "आवाज़ समझ रहा है...",
    liveStart: "लाइव बात",
    liveActive: "लाइव चालू",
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
      "Namaste! Talk live or type to check mandi prices, diseases, fertilizers, log expenses, or switch tabs hands-free.",
    placeholder: "Speak live or type your question...",
    listen: "Listen",
    listening: "Listening...",
    tapToStop: "Listening... Tap to stop",
    transcribing: "Transcribing voice...",
    liveStart: "Live Talk",
    liveActive: "Live On",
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
  const [liveMode, setLiveMode] = useState(false);
  const [listening, setListening] = useState(false);
  const [recordingMode, setRecordingMode] = useState<"speech" | "recorder" | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [inputText, setInputText] = useState("");
  const [interimText, setInterimText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [quickReplies, setQuickReplies] = useState<string[]>(t.defaultChips);
  const [messages, setMessages] = useState<ChatMsg[]>([]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelledRecordingRef = useRef(false);
  const listenCancelledRef = useRef(false);
  const speechCancelledRef = useRef(false);
  const speechEpochRef = useRef(0);
  const fallbackTriggeredRef = useRef(false);
  const liveModeRef = useRef(false);
  const autoSpeakRef = useRef(true);
  const openRef = useRef(false);
  const speechQueueRef = useRef<string[]>([]);
  const speakingRef = useRef(false);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    liveModeRef.current = liveMode;
  }, [liveMode]);

  useEffect(() => {
    autoSpeakRef.current = autoSpeak;
  }, [autoSpeak]);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    setQuickReplies(t.defaultChips);
  }, [lang, t.defaultChips]);

  useEffect(() => {
    if (open) {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [messages, open, interimText]);

  const cancelSpeech = () => {
    speechCancelledRef.current = true;
    speechEpochRef.current += 1;
    speechQueueRef.current = [];
    speakingRef.current = false;
    if (activeAudioRef.current) {
      activeAudioRef.current.onended = null;
      activeAudioRef.current.onerror = null;
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  const clearRecordTimeout = () => {
    if (recordTimeoutRef.current) {
      clearTimeout(recordTimeoutRef.current);
      recordTimeoutRef.current = null;
    }
  };

  const stopMediaStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  const stopRecordingAndTranscribe = () => {
    clearRecordTimeout();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        stopMediaStream();
        setListening(false);
        setRecordingMode(null);
      }
    }
  };

  const cancelAllListening = () => {
    listenCancelledRef.current = true;
    clearRecordTimeout();
    fallbackTriggeredRef.current = false;
    cancelledRecordingRef.current = true;
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort ? rec.abort() : rec.stop();
      } catch {
        // ignore
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    stopMediaStream();
    setListening(false);
    setRecordingMode(null);
    setInterimText("");
  };

  useEffect(() => {
    return () => {
      cancelAllListening();
      cancelSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playNextSentence = async (onQueueEmpty?: () => void) => {
    if (speechCancelledRef.current) {
      speechQueueRef.current = [];
      speakingRef.current = false;
      return;
    }
    if (speakingRef.current || speechQueueRef.current.length === 0) {
      if (!speakingRef.current && speechQueueRef.current.length === 0 && !speechCancelledRef.current) {
        onQueueEmpty?.();
      }
      return;
    }
    const nextText = speechQueueRef.current.shift() ?? "";
    if (!nextText.trim()) {
      void playNextSentence(onQueueEmpty);
      return;
    }
    const myEpoch = speechEpochRef.current;
    speakingRef.current = true;

    const finishOne = () => {
      activeAudioRef.current = null;
      speakingRef.current = false;
      if (speechCancelledRef.current || myEpoch !== speechEpochRef.current) {
        speechQueueRef.current = [];
        return;
      }
      if (speechQueueRef.current.length > 0) {
        void playNextSentence(onQueueEmpty);
      } else {
        onQueueEmpty?.();
      }
    };

    // ponytail: Live Talk prioritizes instant zero-latency browser TTS over edge-tts network round-trip.
    if (liveModeRef.current && typeof window !== "undefined" && "speechSynthesis" in window) {
      const utter = new SpeechSynthesisUtterance(nextText);
      utter.lang = SPEECH_LANG_MAP[lang];
      utter.rate = 0.95;
      utter.onend = finishOne;
      utter.onerror = finishOne;
      window.speechSynthesis.speak(utter);
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/v1/voice/synthesize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: nextText.slice(0, 500), lang }),
      });
      if (speechCancelledRef.current || myEpoch !== speechEpochRef.current) {
        speakingRef.current = false;
        return;
      }
      if (res.ok) {
        const data: VoiceSynthesizeResponse = await res.json();
        if (speechCancelledRef.current || myEpoch !== speechEpochRef.current) {
          speakingRef.current = false;
          return;
        }
        if (data.audio_base64) {
          const audio = new Audio(`data:${data.mime_type ?? "audio/wav"};base64,${data.audio_base64}`);
          activeAudioRef.current = audio;
          audio.onended = finishOne;
          audio.onerror = finishOne;
          await audio.play();
          if (speechCancelledRef.current || myEpoch !== speechEpochRef.current) {
            audio.onended = null;
            audio.onerror = null;
            audio.pause();
            if (activeAudioRef.current === audio) activeAudioRef.current = null;
            speakingRef.current = false;
          }
          return;
        }
      }
    } catch {
      // fall back to browser speechSynthesis unless cancelled
    }

    if (speechCancelledRef.current || myEpoch !== speechEpochRef.current) {
      speakingRef.current = false;
      return;
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const utter = new SpeechSynthesisUtterance(nextText);
      utter.lang = SPEECH_LANG_MAP[lang];
      utter.rate = 0.95;
      utter.onend = finishOne;
      utter.onerror = finishOne;
      window.speechSynthesis.speak(utter);
    } else {
      finishOne();
    }
  };

  const enqueueSentence = (sentence: string, onQueueEmpty?: () => void) => {
    if (speechCancelledRef.current || !sentence.trim()) return;
    speechQueueRef.current.push(sentence.trim());
    void playNextSentence(onQueueEmpty);
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = typeof reader.result === "string" ? reader.result : "";
        const base64 = result.includes(",") ? result.split(",")[1] ?? "" : result;
        resolve(base64);
      };
      reader.onerror = () => reject(new Error("FileReader failed"));
      reader.readAsDataURL(blob);
    });

  const startMediaRecording = async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError(t.micUnsupported);
      setLiveMode(false);
      setListening(false);
      setRecordingMode(null);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (listenCancelledRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        setListening(false);
        setRecordingMode(null);
        return;
      }
      mediaStreamRef.current = stream;
      cancelledRecordingRef.current = false;
      audioChunksRef.current = [];

      const candidates = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
        "audio/ogg",
      ];
      const supportedMime =
        typeof MediaRecorder.isTypeSupported === "function"
          ? candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? ""
          : "";

      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        clearRecordTimeout();
        stopMediaStream();
        mediaRecorderRef.current = null;
        setListening(false);
        setRecordingMode(null);

        if (cancelledRecordingRef.current || listenCancelledRef.current) {
          return;
        }

        const rawMime = supportedMime || recorder.mimeType || "audio/webm";
        const cleanMime = rawMime.split(";")[0] || "audio/webm";
        const audioBlob = new Blob(audioChunksRef.current, { type: rawMime });
        audioChunksRef.current = [];

        if (audioBlob.size === 0) {
          setError(t.micFailed);
          liveModeRef.current = false;
          setLiveMode(false);
          return;
        }

        setTranscribing(true);
        try {
          const audioBase64 = await blobToBase64(audioBlob);
          if (cancelledRecordingRef.current || listenCancelledRef.current) {
            return;
          }
          if (!audioBase64) {
            setError(t.micFailed);
            liveModeRef.current = false;
            setLiveMode(false);
            return;
          }

          const res = await fetch(`${API_BASE}/api/v1/voice/transcribe`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              audio_base64: audioBase64,
              mime_type: cleanMime,
              lang,
            }),
          });
          if (cancelledRecordingRef.current || listenCancelledRef.current) {
            return;
          }
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const data: { transcript?: string } = await res.json();
          if (cancelledRecordingRef.current || listenCancelledRef.current) {
            return;
          }
          const transcript = (data.transcript ?? "").trim();
          if (!isUsableTranscript(transcript)) {
            setError(t.micFailed);
            liveModeRef.current = false;
            setLiveMode(false);
            return;
          }
          if (STOP_WORDS.some((w) => transcript.toLowerCase().includes(w))) {
            liveModeRef.current = false;
            setLiveMode(false);
            return;
          }
          void sendMessage(transcript);
        } catch {
          if (!cancelledRecordingRef.current && !listenCancelledRef.current) {
            setError(t.micFailed);
            liveModeRef.current = false;
            setLiveMode(false);
          }
        } finally {
          setTranscribing(false);
        }
      };

      setListening(true);
      setRecordingMode("recorder");
      recorder.start();
      recordTimeoutRef.current = setTimeout(() => {
        stopRecordingAndTranscribe();
      }, 8000);
    } catch {
      stopMediaStream();
      setListening(false);
      setRecordingMode(null);
      setError(t.micFailed);
      setLiveMode(false);
    }
  };

  const startListening = () => {
    // Barge-in: stop bot audio immediately when user taps mic
    cancelSpeech();
    listenCancelledRef.current = false;
    setError(null);

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      void startMediaRecording();
      return;
    }

    fallbackTriggeredRef.current = false;
    setListening(true);
    setRecordingMode("speech");

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SpeechRec as any)();
    recognitionRef.current = rec;
    rec.lang = SPEECH_LANG_MAP[lang];
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (ev: any) => {
      if (listenCancelledRef.current) return;
      let interim = "";
      let finalStr = "";
      let sawFinal = false;
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const piece = ev.results[i]?.[0]?.transcript ?? "";
        if (ev.results[i].isFinal) {
          sawFinal = true;
          finalStr += piece;
        } else {
          interim += piece;
        }
      }
      setInterimText(interim);
      if (sawFinal) {
        setInterimText("");
        setListening(false);
        setRecordingMode(null);
        recognitionRef.current = null;
        const cleaned = finalStr.trim();
        if (!isUsableTranscript(cleaned)) {
          setError(t.micFailed);
          liveModeRef.current = false;
          setLiveMode(false);
          return;
        }
        if (STOP_WORDS.some((w) => cleaned.toLowerCase().includes(w))) {
          liveModeRef.current = false;
          setLiveMode(false);
          return;
        }
        void sendMessage(cleaned);
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onerror = (ev: any) => {
      const errCode = String(ev?.error ?? "");
      recognitionRef.current = null;
      setInterimText("");

      if (listenCancelledRef.current || errCode === "aborted") {
        setListening(false);
        setRecordingMode(null);
        return;
      }

      if (errCode === "not-allowed" || errCode === "service-not-allowed") {
        setListening(false);
        setRecordingMode(null);
        liveModeRef.current = false;
        setLiveMode(false);
        setError(t.micFailed);
        return;
      }

      fallbackTriggeredRef.current = true;
      void startMediaRecording();
    };

    rec.onend = () => {
      if (fallbackTriggeredRef.current) {
        return;
      }
      recognitionRef.current = null;
      setListening(false);
      setRecordingMode(null);
      setInterimText("");
    };

    try {
      rec.start();
    } catch {
      if (listenCancelledRef.current) {
        setListening(false);
        setRecordingMode(null);
        return;
      }
      fallbackTriggeredRef.current = true;
      recognitionRef.current = null;
      void startMediaRecording();
    }
  };

  const sendMessage = async (overrideText?: string) => {
    const msgText = (overrideText ?? inputText).trim();
    if (!msgText || loading) return;

    cancelSpeech();
    if (autoSpeakRef.current && openRef.current) {
      speechCancelledRef.current = false;
    }
    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: "user", text: msgText };
    const botId = `b-${Date.now() + 1}`;
    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, { id: botId, role: "assistant", text: "" }]);
    setInputText("");
    setError(null);
    setLoading(true);

    let streamedText = "";
    let sentenceBuf = "";
    const maybeRelisten = () => {
      if (openRef.current && liveModeRef.current) {
        startListening();
      }
    };

    try {
      const res = await fetch(`${API_BASE}/api/v1/chat/stream`, {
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

      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let sseBuf = "";
      let currentEvent = "message";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        sseBuf += decoder.decode(value, { stream: true });
        const lines = sseBuf.split("\n");
        sseBuf = lines.pop() ?? "";

        for (const rawLine of lines) {
          const line = rawLine.trimEnd();
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            const payloadStr = line.slice(5).trim();
            if (!payloadStr) continue;
            const data = JSON.parse(payloadStr);

            if (currentEvent === "action") {
              const act = (data.action ?? "none") as ChatActionType;
              const params = (data.action_params ?? {}) as Record<string, unknown>;
              setMessages((prev) =>
                prev.map((m) => (m.id === botId ? { ...m, action: act, actionParams: params } : m))
              );
              if (act !== "none") {
                onExecuteAction(act, params);
              }
            } else if (currentEvent === "delta") {
              const piece = String(data.text ?? "");
              streamedText += piece;
              sentenceBuf += piece;
              setMessages((prev) =>
                prev.map((m) => (m.id === botId ? { ...m, text: streamedText } : m))
              );

              if (autoSpeakRef.current && openRef.current && !speechCancelledRef.current) {
                const match = sentenceBuf.match(/^([\s\S]*?[.।?!])(?:\s+|$)/);
                if (match) {
                  enqueueSentence(match[1]);
                  sentenceBuf = sentenceBuf.slice(match[0].length);
                }
              }
            } else if (currentEvent === "done") {
              const doneData = data as Partial<ChatTurnResponse>;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === botId
                    ? { ...m, intent: doneData.intent, kvkContact: doneData.kvk_contact }
                    : m
                )
              );
              if (Array.isArray(doneData.quick_replies)) {
                const cleanChips = doneData.quick_replies
                  .map((chip) => (typeof chip === "string" ? chip.trim() : ""))
                  .filter(Boolean);
                if (cleanChips.length > 0) {
                  setQuickReplies(cleanChips);
                }
              }
            }
          }
        }
      }

      if (autoSpeakRef.current && openRef.current && !speechCancelledRef.current) {
        if (sentenceBuf.trim()) {
          enqueueSentence(sentenceBuf.trim(), maybeRelisten);
        } else if (!speakingRef.current && speechQueueRef.current.length === 0) {
          maybeRelisten();
        }
      } else {
        maybeRelisten();
      }
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== botId || m.text.trim().length > 0));
      setError(
        lang === "mr"
          ? "सहाय्यकाशी संपर्क होऊ शकला नाही. कृपया पुन्हा प्रयत्न करा."
          : lang === "hi"
          ? "सहायक से संपर्क नहीं हो पाया। कृपया फिर कोशिश करें।"
          : "Could not reach assistant. Please try again."
      );
      setLiveMode(false);
    } finally {
      setLoading(false);
    }
  };

  const toggleLiveMode = () => {
    if (liveMode) {
      liveModeRef.current = false;
      setLiveMode(false);
      cancelAllListening();
      cancelSpeech();
    } else {
      autoSpeakRef.current = true;
      liveModeRef.current = true;
      setAutoSpeak(true);
      setLiveMode(true);
      startListening();
    }
  };

  return (
    <>
      {/* Floating Chatbot Icon Launcher (sits cleanly above 4-tab bottom bar) */}
      {!open && (
        <div className="fixed bottom-24 right-4 sm:bottom-6 sm:right-6 z-40 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              openRef.current = true;
              setOpen(true);
            }}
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

      {/* Slide-Up Real-Time Conversational Chat Drawer */}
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
            <header className="px-3.5 sm:px-4 py-2.5 sm:py-3 border-b border-[#C9C4B0] bg-[#F7F4EC] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                <span className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full bg-[#556B2F] text-white">
                  <Sprout className="h-4 w-4 sm:h-5 sm:w-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-[13px] sm:text-sm font-bold text-[#1F2414] leading-snug">{t.title}</h2>
                  <p className="text-[11px] font-medium text-[#495238] leading-snug">
                    {farm.crop_names[lang]} · {farm.location.taluka_names[lang]} · {farm.area.acres.toFixed(1)}{" "}
                    {lang === "mr" ? "एकर" : lang === "hi" ? "एकड़" : "acres"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={toggleLiveMode}
                  className={`inline-flex h-9 sm:h-10 items-center gap-1 sm:gap-1.5 rounded-full border px-2.5 sm:px-3 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                    liveMode
                      ? "border-[#C65D36] bg-[#FCE8E0] text-[#6D2812] animate-pulse"
                      : "border-[#556B2F] bg-[#E2EFE9] text-[#1E3F31] hover:bg-[#556B2F] hover:text-white"
                  }`}
                >
                  <Radio className="h-3.5 w-3.5 shrink-0" />
                  <span>{liveMode ? t.liveActive : t.liveStart}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !autoSpeak;
                    autoSpeakRef.current = next;
                    if (!next) cancelSpeech();
                    setAutoSpeak(next);
                  }}
                  title={autoSpeak ? t.autoSpeakOn : t.autoSpeakOff}
                  aria-label={autoSpeak ? t.autoSpeakOn : t.autoSpeakOff}
                  className={`inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border transition-colors ${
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
                    openRef.current = false;
                    liveModeRef.current = false;
                    setLiveMode(false);
                    cancelAllListening();
                    cancelSpeech();
                    setOpen(false);
                  }}
                  aria-label="Close assistant"
                  className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-[#C9C4B0] bg-white text-[#1F2414] hover:bg-[#EAD9B5]"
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
                    <p>
                      {m.text || (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#495238]">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#556B2F]" />
                          ...
                        </span>
                      )}
                    </p>
                    {m.role === "assistant" && m.text && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            cancelSpeech();
                            speechCancelledRef.current = false;
                            enqueueSentence(m.text);
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-[#C9C4B0] bg-white px-3 py-1 text-xs font-semibold text-[#1F2414] hover:bg-[#EAD9B5]"
                        >
                          <Volume2 className="h-3.5 w-3.5 text-[#556B2F]" />
                          {t.listen}
                        </button>
                        {m.action && m.action !== "none" && m.action !== "call_kvk" && (
                          <button
                            type="button"
                            onClick={() => onExecuteAction(m.action!, m.actionParams ?? {})}
                            className="inline-flex items-center gap-1 rounded-full border border-[#556B2F] bg-white px-3 py-1 text-xs font-semibold text-[#556B2F] hover:bg-[#E2EFE9]"
                          >
                            {t.openAction}
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        )}
                        {(m.intent === "disease" || m.action === "call_kvk") && (
                          <a
                            href={`tel:${
                              typeof m.actionParams?.phone === "string" && m.actionParams.phone.trim()
                                ? m.actionParams.phone.trim()
                                : farm.location.kvk.phone
                            }`}
                            onClick={() => {
                              if (m.action === "call_kvk") {
                                onExecuteAction("call_kvk", m.actionParams ?? {});
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-full border border-[#C9C4B0] bg-white px-3 py-1 text-xs font-semibold text-[#6D2812] hover:bg-[#FCE8E0]"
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

              {error && (
                <div className="rounded-xl border border-[#C65D36]/30 bg-[#FCE8E0] px-3.5 py-2 text-xs font-medium text-[#6D2812]">
                  {error}
                </div>
              )}
            </div>

            {/* Quick-Reply Chips */}
            <div className="px-3.5 sm:px-4 py-2 flex flex-wrap items-center gap-1.5 sm:gap-2 border-t border-[#C9C4B0]/60 bg-[#F7F4EC]">
              {quickReplies.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => void sendMessage(chip)}
                  className="rounded-full bg-[#EAD9B5] px-3 py-1.5 text-xs font-semibold text-[#354414] hover:bg-[#DAD4BE] transition-colors"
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
                disabled={transcribing}
                onClick={() => {
                  if (listening) {
                    if (recordingMode === "recorder") {
                      stopRecordingAndTranscribe();
                    } else {
                      cancelAllListening();
                    }
                  } else {
                    startListening();
                  }
                }}
                title={listening ? t.tapToStop : t.fabLabel}
                aria-label={transcribing ? t.transcribing : listening ? t.tapToStop : t.fabLabel}
                className={`h-11 w-11 shrink-0 rounded-full flex items-center justify-center transition-all disabled:opacity-60 ${
                  listening
                    ? "bg-[#C65D36] text-white animate-pulse"
                    : "bg-[#556B2F] text-white hover:bg-[#354414]"
                }`}
              >
                {transcribing ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : listening ? (
                  <Square className="h-4 w-4 fill-current" />
                ) : (
                  <Mic className="h-5 w-5" />
                )}
              </button>

              <input
                type="text"
                value={interimText || inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={transcribing ? t.transcribing : listening ? t.tapToStop : t.placeholder}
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
