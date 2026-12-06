'use client';

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    async function init() {
      if (!isSupabaseConfigured) {
        setReady(true);
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      const tokenHash = params.get("token_hash");
      const type = params.get("type");
      if (code) await supabase.auth.exchangeCodeForSession(code);
      else if (tokenHash && type)
        await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as "recovery" });
      const { data } = await supabase.auth.getSession();
      setHasSession(Boolean(data.session));
      setReady(true);
    }
    init();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    if (password !== confirm) {
      setMessage("Konfirmasi sandi tidak cocok.");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) setMessage(error.message);
    else {
      setMessage("Sandi berhasil diperbarui. Mengarahkan ke dashboard...");
      setTimeout(() => router.push("/dashboard"), 1200);
    }
    setLoading(false);
  }

  return (
    <main className="min-h-screen bg-[#f6f7fb] flex items-center justify-center p-6">
      <section className="w-full max-w-md bg-white rounded-3xl p-8 shadow-xl shadow-indigo-100/50 border border-slate-100">
        <div className="mb-8">
          <p className="text-indigo-600 font-bold text-sm">KULIAH PLANNER</p>
          <h1 className="text-3xl font-bold text-slate-900 mt-2">Atur sandi baru</h1>
        </div>
        {!ready ? (
          <p className="text-slate-500">Memeriksa tautan...</p>
        ) : !hasSession ? (
          <div className="space-y-4">
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-700">
              Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru dari
              halaman masuk.
            </p>
            <button onClick={() => router.push("/login")} className="w-full rounded-xl bg-indigo-600 py-3 font-semibold text-white hover:bg-indigo-700">
              Ke halaman masuk
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <label className="block text-sm font-medium text-slate-700">
              Sandi baru
              <input required minLength={6} type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-indigo-500" placeholder="Minimal 6 karakter" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Ulangi sandi baru
              <input required minLength={6} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-indigo-500" placeholder="Ulangi sandi" />
            </label>
            {message && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-700">{message}</p>}
            <button disabled={loading} className="w-full rounded-xl bg-indigo-600 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
              {loading ? "Menyimpan..." : "Simpan sandi baru"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
