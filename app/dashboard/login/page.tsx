"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { EyeIcon, EyeOffIcon, LogoMark } from "@/components/Icons";
import { getSupabaseBrowser } from "@/lib/supabase/client";

type LoginMethod = "password" | "magic" | "forgot";

export default function DashboardLoginPage() {
  const router = useRouter();
  const [method, setMethod] = useState<LoginMethod>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState(() => {
    if (typeof window === "undefined") return "";
    if (!sessionStorage.getItem("dashboardRemoved")) return "";
    sessionStorage.removeItem("dashboardRemoved");
    return "تم إزالة حسابك من لوحة التحكم. تواصل مع المالك.";
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/dashboard");
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) router.replace("/dashboard");
    });
    return () => data.subscription.unsubscribe();
  }, [router]);

  function switchMethod(next: LoginMethod) {
    setMethod(next);
    setError("");
    setStatus("");
  }

  async function onPasswordSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setStatus("");
    try {
      const { error: signError } =
        await getSupabaseBrowser().auth.signInWithPassword({
          email: email.trim(),
          password,
        });
      if (signError) throw signError;
      router.replace("/dashboard");
    } catch {
      setError("البريد أو كلمة السر غير صحيحة.");
    } finally {
      setLoading(false);
    }
  }

  async function onMagicLinkSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setStatus("");
    try {
      const { error: otpError } = await getSupabaseBrowser().auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: false,
          emailRedirectTo: `${window.location.origin}/dashboard`,
        },
      });
      if (otpError) throw otpError;
      setStatus(
        "تم إرسال رابط الدخول إلى بريدك. افتحي الرسالة واضغطي على الرابط.",
      );
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      if (/signups not allowed|user not found|unable/i.test(message)) {
        setError("هذا البريد مش مسجّل في لوحة التحكم.");
      } else if (/rate|too many/i.test(message)) {
        setError("حاولت كتير. استني شوية وابعتي الرابط تاني.");
      } else {
        setError("فشل إرسال رابط الدخول. تأكد من البريد وحاول تاني.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function onForgotSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setStatus("");
    try {
      const { error: resetError } =
        await getSupabaseBrowser().auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/dashboard/reset-password`,
        });
      if (resetError) throw resetError;
      setStatus(
        "تم إرسال رابط استعادة كلمة السر. افتحي الرسالة واضغطي الرابط عيّني كلمة سر جديدة.",
      );
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      if (/rate|too many/i.test(message)) {
        setError("حاولت كتير. استني شوية وابعتي الرابط تاني.");
      } else {
        setError("فشل إرسال رابط الاستعادة. تأكد من البريد وحاول تاني.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-md space-y-4 rounded-3xl border border-line bg-card p-6">
        <div className="flex items-center gap-3">
          <LogoMark
            className="h-12 w-12"
            src="/assets/logo.jpeg"
            alt="ونس"
            priority
          />
          <div>
            <h1 className="text-xl font-extrabold">ونس</h1>
            <p className="text-sm text-muted">دخول لوحة المتجر</p>
          </div>
        </div>

        {method !== "forgot" ? (
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-chip p-1">
            <button
              type="button"
              onClick={() => switchMethod("password")}
              className={`rounded-xl py-2.5 text-sm font-bold transition ${
                method === "password"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted"
              }`}
            >
              كلمة السر
            </button>
            <button
              type="button"
              onClick={() => switchMethod("magic")}
              className={`rounded-xl py-2.5 text-sm font-bold transition ${
                method === "magic"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted"
              }`}
            >
              رابط البريد
            </button>
          </div>
        ) : null}

        {method === "password" ? (
          <form onSubmit={onPasswordSubmit} className="space-y-4">
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">البريد</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-input-border bg-input-background px-3 py-3 outline-none focus:border-primary"
                dir="ltr"
                autoComplete="email"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">كلمة السر</span>
              <span className="relative block" dir="ltr">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-input-border bg-input-background py-3 pl-3 pr-11 outline-none focus:border-primary"
                  dir="ltr"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((open) => !open)}
                  className="absolute inset-y-0 right-0 inline-flex min-w-11 items-center justify-center text-muted hover:text-foreground"
                  aria-label={
                    showPassword ? "إخفاء كلمة السر" : "إظهار كلمة السر"
                  }
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOffIcon className="h-5 w-5" />
                  ) : (
                    <EyeIcon className="h-5 w-5" />
                  )}
                </button>
              </span>
            </label>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => switchMethod("forgot")}
                className="text-sm font-bold text-primary hover:underline"
              >
                نسيت كلمة السر؟
              </button>
            </div>
            {error ? <p className="text-sm text-error">{error}</p> : null}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-primary py-3 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
            >
              {loading ? "جاري الدخول..." : "دخول"}
            </button>
          </form>
        ) : method === "magic" ? (
          <form onSubmit={onMagicLinkSubmit} className="space-y-4">
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">البريد</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-input-border bg-input-background px-3 py-3 outline-none focus:border-primary"
                dir="ltr"
                autoComplete="email"
              />
            </label>
            <p className="text-xs leading-5 text-muted">
              هنبعت رابط دخول لمرة واحدة على بريدك. اضغطي الرابط للدخول — من غير
              SMTP ولا رمز.
            </p>
            {status ? <p className="text-sm text-success">{status}</p> : null}
            {error ? <p className="text-sm text-error">{error}</p> : null}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-primary py-3 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
            >
              {loading ? "جاري الإرسال..." : "إرسال رابط الدخول"}
            </button>
          </form>
        ) : (
          <form onSubmit={onForgotSubmit} className="space-y-4">
            <button
              type="button"
              onClick={() => switchMethod("password")}
              className="text-sm font-bold text-muted hover:text-foreground"
            >
              ← رجوع
            </button>
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">البريد</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-input-border bg-input-background px-3 py-3 outline-none focus:border-primary"
                dir="ltr"
                autoComplete="email"
              />
            </label>
            <p className="text-xs leading-5 text-muted">
              هنبعت رابط استعادة على بريدك. اضغطي الرابط وعيّني كلمة سر جديدة.
            </p>
            {status ? <p className="text-sm text-success">{status}</p> : null}
            {error ? <p className="text-sm text-error">{error}</p> : null}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-primary py-3 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
            >
              {loading ? "جاري الإرسال..." : "إرسال رابط الاستعادة"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
