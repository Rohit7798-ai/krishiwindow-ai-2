"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, CheckCircle2, Loader2, LogIn, UserPlus } from "lucide-react";
import { DISTRICTS } from "@/lib/reference";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import type { DistrictId, Lang } from "@/lib/types";

const LABELS: Record<Lang, Record<string, string>> = {
  en: {
    appTitle: "Smart Shetkari",
    back: "Back to App",
    loginTab: "Login",
    signupTab: "Sign Up",
    loginTitle: "Welcome back, Farmer",
    signupTitle: "Create your Farmer Account",
    subtitle: "Save your farm details, diary logs, and join farmer discussions across devices.",
    fullName: "Full Name",
    namePlaceholder: "e.g. Ramesh Patil",
    district: "District",
    email: "Email Address",
    emailPlaceholder: "farmer@example.com",
    password: "Password",
    passwordPlaceholder: "At least 6 characters",
    loginBtn: "Login",
    signupBtn: "Create Account",
    notConfigured:
      "Supabase is not configured yet for the web app. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to apps/web/.env.local and restart the dev server.",
    signupConfirmEmail:
      "Account created! Please check your email to confirm your account, then log in.",
    signupSuccess: "Account created! Redirecting to your farm dashboard...",
    loginSuccess: "Logged in! Redirecting...",
    passwordShort: "Password must be at least 6 characters.",
  },
  mr: {
    appTitle: "स्मार्ट शेतकरी",
    back: "अॅपवर परत जा",
    loginTab: "लॉगिन",
    signupTab: "नवीन खाते",
    loginTitle: "पुन्हा स्वागत आहे",
    signupTitle: "शेतकरी खाते तयार करा",
    subtitle: "तुमच्या शेताची माहिती, नोंदवही आणि समुदाय चर्चा सर्व फोनवर सुरक्षित ठेवा.",
    fullName: "पूर्ण नाव",
    namePlaceholder: "उदा. रमेश पाटील",
    district: "जिल्हा",
    email: "ईमेल पत्ता",
    emailPlaceholder: "farmer@example.com",
    password: "पासवर्ड",
    passwordPlaceholder: "किमान ६ अक्षरे",
    loginBtn: "लॉगिन करा",
    signupBtn: "खाते तयार करा",
    notConfigured:
      "वेब अॅपसाठी Supabase अजून सेट केलेले नाही. apps/web/.env.local मध्ये NEXT_PUBLIC_SUPABASE_URL आणि NEXT_PUBLIC_SUPABASE_ANON_KEY जोडून सर्व्हर पुन्हा सुरू करा.",
    signupConfirmEmail:
      "खाते तयार झाले! कृपया तुमचा ईमेल तपासा, खाते पुष्टी करा आणि नंतर लॉगिन करा.",
    signupSuccess: "खाते तयार झाले! डॅशबोर्डवर जात आहोत...",
    loginSuccess: "लॉगिन यशस्वी! डॅशबोर्डवर जात आहोत...",
    passwordShort: "पासवर्ड किमान ६ अक्षरांचा असावा.",
  },
  hi: {
    appTitle: "स्मार्ट शेतकरी",
    back: "ऐप पर वापस जाएं",
    loginTab: "लॉगिन",
    signupTab: "नया खाता",
    loginTitle: "आपका स्वागत है",
    signupTitle: "किसान खाता बनाएं",
    subtitle: "अपनी खेती की जानकारी, डायरी और चर्चाएं सभी डिवाइस पर सुरक्षित रखें।",
    fullName: "पूरा नाम",
    namePlaceholder: "जैसे रमेश पाटिल",
    district: "जिला",
    email: "ईमेल पता",
    emailPlaceholder: "farmer@example.com",
    password: "पासवर्ड",
    passwordPlaceholder: "कम से कम 6 अक्षर",
    loginBtn: "लॉगिन करें",
    signupBtn: "खाता बनाएं",
    notConfigured:
      "वेब ऐप के लिए Supabase अभी कॉन्फ़िगर नहीं है। apps/web/.env.local में NEXT_PUBLIC_SUPABASE_URL और NEXT_PUBLIC_SUPABASE_ANON_KEY जोड़कर सर्वर पुनः चालू करें।",
    signupConfirmEmail:
      "खाता बन गया! कृपया अपना ईमेल जांचें, खाता सत्यापित करें और फिर लॉगिन करें।",
    signupSuccess: "खाता बन गया! डैशबोर्ड पर जा रहे हैं...",
    loginSuccess: "लॉगिन सफल! डैशबोर्ड पर जा रहे हैं...",
    passwordShort: "पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।",
  },
};

export default function AuthPage() {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>("mr");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [fullName, setFullName] = useState("");
  const [district, setDistrict] = useState<DistrictId>("nashik");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const t = LABELS[lang];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const supabase = getSupabase();
    if (!supabase) {
      setError(t.notConfigured);
      return;
    }
    if (password.length < 6) {
      setError(t.passwordShort);
      return;
    }

    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              district,
            },
          },
        });
        if (signUpErr) throw signUpErr;
        if (data.session) {
          setNotice(t.signupSuccess);
          router.push("/");
        } else {
          setNotice(t.signupConfirmEmail);
          setMode("login");
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        setNotice(t.loginSuccess);
        router.push("/");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F7F4EC] text-[#1F2414] px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-md space-y-5">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#C9C4B0] bg-white px-3 py-1.5 text-xs font-semibold text-[#1F2414] hover:bg-[#F1EDE1]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t.back}
          </Link>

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
                className={`min-h-[32px] rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                  lang === l ? "bg-[#556B2F] text-white" : "text-[#495238] hover:bg-[#F1EDE1]"
                }`}
              >
                {l === "mr" ? "मराठी" : l === "hi" ? "हिंदी" : "EN"}
              </button>
            ))}
          </div>
        </header>

        {/* Auth Card */}
        <section className="rounded-3xl border border-[#C9C4B0] bg-white p-6 space-y-5 shadow-sm">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt={t.appTitle} className="h-11 w-11 rounded-full object-cover shrink-0" />
            <div>
              <h1 className="text-lg font-bold text-[#1F2414]">
                {mode === "login" ? t.loginTitle : t.signupTitle}
              </h1>
              <p className="text-xs text-[#495238]">{t.subtitle}</p>
            </div>
          </div>

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 rounded-full border border-[#C9C4B0] bg-[#F1EDE1] p-1 gap-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-full text-xs font-bold transition-colors ${
                mode === "login" ? "bg-[#556B2F] text-white" : "text-[#495238] hover:text-[#1F2414]"
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              {t.loginTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-full text-xs font-bold transition-colors ${
                mode === "signup" ? "bg-[#556B2F] text-white" : "text-[#495238] hover:text-[#1F2414]"
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              {t.signupTab}
            </button>
          </div>

          {!isSupabaseConfigured && (
            <div className="rounded-xl border border-[#C65D36]/30 bg-[#FCE8E0] p-3 text-xs text-[#6D2812] leading-relaxed">
              {t.notConfigured}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-[#C65D36]/30 bg-[#FCE8E0] p-3 text-xs font-medium text-[#6D2812]">
              {error}
            </div>
          )}

          {notice && (
            <div className="rounded-xl border border-[#477A65]/30 bg-[#E2EFE9] p-3 text-xs font-medium text-[#1E3F31] flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "signup" && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#495238] mb-1">{t.fullName}</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t.namePlaceholder}
                    className="min-h-[48px] w-full rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3.5 text-sm text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#495238] mb-1">{t.district}</label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value as DistrictId)}
                    className="min-h-[48px] w-full rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3.5 text-sm font-medium text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
                  >
                    {(Object.keys(DISTRICTS) as DistrictId[]).map((dId) => (
                      <option key={dId} value={dId}>
                        {DISTRICTS[dId].names[lang]}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#495238] mb-1">{t.email}</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.emailPlaceholder}
                className="min-h-[48px] w-full rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3.5 text-sm text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#495238] mb-1">{t.password}</label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.passwordPlaceholder}
                className="min-h-[48px] w-full rounded-xl border border-[#C9C4B0] bg-[#F1EDE1] px-3.5 text-sm text-[#1F2414] focus:border-[#556B2F] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] rounded-full bg-[#556B2F] text-sm font-bold text-white hover:bg-[#354414] active:scale-[0.99] disabled:opacity-60 transition"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === "login" ? (
                <LogIn className="h-4 w-4" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              <span>{mode === "login" ? t.loginBtn : t.signupBtn}</span>
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
