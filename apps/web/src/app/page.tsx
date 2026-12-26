"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2, LogIn, LogOut, Wifi, WifiOff } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { FarmDashboard } from "@/components/FarmDashboard";
import { FarmOnboarding } from "@/components/FarmOnboarding";
import { fetchWithRetry } from "@/lib/network";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import type { FarmContextResponse, FarmOnboardingInput, Lang } from "@/lib/types";

const HEADER_TEXT: Record<Lang, { title: string; subtitle: string; online: string; offline: string }> = {
  en: { title: "Smart Shetkari", subtitle: "Dhule · Jalgaon · Nashik", online: "Online", offline: "Offline (Cached)" },
  mr: { title: "स्मार्ट शेतकरी", subtitle: "धुळे · जळगाव · नाशिक", online: "ऑनलाइन", offline: "ऑफलाइन (जतन केलेले)" },
  hi: { title: "स्मार्ट शेतकरी", subtitle: "धुले · जलगांव · नासिक", online: "ऑनलाइन", offline: "ऑफ़लाइन (सहेजा गया)" },
};

const STORAGE_INPUT_KEY = "kw2_farm_input";
const STORAGE_CONTEXT_KEY = "kw2_farm_context";
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export default function HomePage() {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>("mr");
  const [savedInput, setSavedInput] = useState<FarmOnboardingInput | null>(null);
  const [context, setContext] = useState<FarmContextResponse | null>(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(!isSupabaseConfigured);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setAuthChecked(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      const sessionUser = data.session?.user ?? null;
      if (!sessionUser) {
        router.replace("/auth");
        return;
      }
      setUser(sessionUser);
      setAuthChecked(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const sessionUser = session?.user ?? null;
      setUser(sessionUser);
      if (!sessionUser) {
        router.replace("/auth");
      } else {
        setAuthChecked(true);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [router]);

  const handleLogout = async () => {
    await getSupabase()?.auth.signOut();
    setUser(null);
    router.replace("/auth");
  };

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    setOffline(!navigator.onLine);
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    try {
      const rawInput = localStorage.getItem(STORAGE_INPUT_KEY);
      const rawCtx = localStorage.getItem(STORAGE_CONTEXT_KEY);
      if (rawInput) setSavedInput(JSON.parse(rawInput));
      if (rawCtx) {
        const parsedCtx: FarmContextResponse = JSON.parse(rawCtx);
        setContext(parsedCtx);
        if (rawInput && !parsedCtx.stage?.actions_i18n && navigator.onLine) {
          void handleOnboardingSubmit(JSON.parse(rawInput));
        }
      }
    } catch {
      // ignore corrupted local storage
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const handleOnboardingSubmit = async (input: FarmOnboardingInput) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWithRetry(`${API_BASE}/api/v1/farm/context`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data: FarmContextResponse = await res.json();
      localStorage.setItem(STORAGE_INPUT_KEY, JSON.stringify(input));
      localStorage.setItem(STORAGE_CONTEXT_KEY, JSON.stringify(data));
      // Best-effort Supabase persistence when configured on backend
      fetch(`${API_BASE}/api/v1/farm/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          district: data.location.district,
          taluka: data.location.taluka_id,
          crop_id: data.crop_id,
          sowing_date: input.sowing_date ?? null,
          area_input_value: data.area.input_value,
          area_input_unit: data.area.input_unit,
          area_acres: data.area.acres,
          area_hectares: data.area.hectares,
          latitude: data.location.latitude,
          longitude: data.location.longitude,
          location_source: data.location.location_source,
          village_name: data.location.village_name ?? null,
        }),
      }).catch(() => {});
      setSavedInput(input);
      setContext(data);
      setEditing(false);
    } catch (err) {
      const fallback =
        lang === "mr"
          ? "सर्व्हरशी संपर्क होऊ शकला नाही. कृपया इंटरनेट किंवा API तपासा."
          : lang === "hi"
          ? "सर्वर से संपर्क नहीं हो सका। कृपया इंटरनेट या API जांचें।"
          : `Failed to connect to Smart Shetkari API (${API_BASE}).`;
      const detail = err instanceof Error && err.message && err.message !== "Failed to fetch" ? err.message : "";
      setError(detail ? `${fallback} (${detail})` : fallback);
    } finally {
      setLoading(false);
    }
  };

  if (!authChecked) {
    return (
      <main className="min-h-screen bg-[#F7F4EC] text-[#1F2414] flex items-center justify-center px-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#495238]">
          <Loader2 className="h-4 w-4 animate-spin text-[#556B2F]" />
          <span>{HEADER_TEXT[lang].title}</span>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7F4EC] text-[#1F2414] px-4 py-4 sm:px-6 lg:px-8">
      <header className="mx-auto max-w-5xl mb-5 pb-3 border-b border-[#C9C4B0] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt={HEADER_TEXT[lang].title}
            className="h-10 w-10 rounded-full object-cover shrink-0"
          />
          <div>
            <h1 className="font-display text-lg font-bold text-[#1F2414] leading-tight">
              {HEADER_TEXT[lang].title}
            </h1>
            <p className="text-xs font-medium text-[#495238]">{HEADER_TEXT[lang].subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C65D36]/30 bg-[#FCE8E0] px-3 py-1.5 text-xs font-bold text-[#6D2812] hover:bg-[#FCE8E0]/80 active:scale-95 transition"
              title={user.email ?? undefined}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{lang === "mr" ? "लॉगआउट" : lang === "hi" ? "लॉगआउट" : "Logout"}</span>
            </button>
          ) : (
            <Link
              href="/auth"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C9C4B0] bg-white px-3 py-1.5 text-xs font-semibold text-[#1F2414] hover:bg-[#F1EDE1]"
            >
              <LogIn className="h-3.5 w-3.5 text-[#556B2F]" />
              <span>{lang === "mr" ? "लॉगिन" : lang === "hi" ? "लॉगिन" : "Login"}</span>
            </Link>
          )}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-xs font-medium tabular-nums ${
              offline
                ? "border-[#C65D36]/30 bg-[#FCE8E0] text-[#6D2812]"
                : "border-[#477A65]/30 bg-[#E2EFE9] text-[#1E3F31]"
            }`}
          >
            {offline ? (
              <WifiOff className="h-3.5 w-3.5 text-[#C65D36]" />
            ) : (
              <Wifi className="h-3.5 w-3.5 text-[#477A65]" />
            )}
            <span className="hidden sm:inline">
              {offline ? HEADER_TEXT[lang].offline : HEADER_TEXT[lang].online}
            </span>
          </span>
          <div
            role="group"
            aria-label="Language selector"
            className="inline-flex items-center rounded-full border border-[#C9C4B0] bg-white p-1 gap-0.5"
          >
            {(["mr", "hi", "en"] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                className={`min-h-[38px] rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  lang === l
                    ? "bg-[#556B2F] text-white"
                    : "text-[#495238] hover:bg-[#F1EDE1]"
                }`}
              >
                {l === "mr" ? "मराठी" : l === "hi" ? "हिंदी" : "EN"}
              </button>
            ))}
          </div>
        </div>
      </header>

      {!context || editing ? (
        <FarmOnboarding
          lang={lang}
          initial={savedInput}
          loading={loading}
          error={error}
          onSubmit={handleOnboardingSubmit}
          onCancel={context ? () => setEditing(false) : undefined}
        />
      ) : (
        <FarmDashboard lang={lang} data={context} onEdit={() => setEditing(true)} />
      )}
    </main>
  );
}
