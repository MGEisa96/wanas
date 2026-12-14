"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { EyeIcon, EyeOffIcon, LogoMark } from "@/components/Icons";
import { getSupabaseBrowser } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    void supabase.auth.getSession().then(({ data: sessionData }) => {
      if (sessionData.session) setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("كلمة السر لازم تكون 8 حروف على الأقل.");
      return;
    }
    if (password !== confirm) {
      setError("كلمتا السر مش متطابقتين.");
      return;
    }
    setLoading(true);
    try {
      const { error: updateError } = await getSupabaseBrowser().auth.updateUser({
        password,
      });
      if (updateError) throw updateError;
      router.replace("/dashboard");
    } catch {
      setError("فشل تحديث كلمة السر. اطلبي رابط جديد من صفحة الدخول.");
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
            <h1 className="text-xl font-extrabold">كلمة سر جديدة</h1>
            <p className="text-sm text-muted">تعيين كلمة السر بعد رابط الاستعادة</p>
          </div>
        </div>

        {!ready ? (
          <p className="text-sm text-muted">
            افتحي رابط الاستعادة من بريدك أولاً. لو الرابط منتهي، ارجعي لصفحة
            الدخول واطلبي رابط جديد.
          </p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">كلمة السر الجديدة</span>
              <span className="relative block" dir="ltr">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-input-border bg-input-background py-3 pl-3 pr-11 outline-none focus:border-primary"
                  dir="ltr"
                  autoComplete="new-password"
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
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">تأكيد كلمة السر</span>
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="w-full rounded-xl border border-input-border bg-input-background px-3 py-3 outline-none focus:border-primary"
                dir="ltr"
                autoComplete="new-password"
              />
            </label>
            {error ? <p className="text-sm text-error">{error}</p> : null}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-primary py-3 text-sm font-bold text-white hover:bg-primary-hover disabled:opacity-60"
            >
              {loading ? "جاري الحفظ..." : "حفظ كلمة السر"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
