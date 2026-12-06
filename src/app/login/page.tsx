'use client';

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export default function LoginPage() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.push("/dashboard");
    });
  }, [router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    if (!isSupabaseConfigured) {
      setMessage("Hubungkan Supabase dulu melalui file .env.local.");
      setLoading(false);
      return;
    }
    const result = mode === "login"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    if (result.error) setMessage(result.error.message);
    else if (mode === "signup") setMessage("Akun dibuat. Cek email untuk verifikasi.");
    else router.push("/dashboard");
    setLoading(false);
  }

  return (
    <main className="min-h-screen bg-[#f6f7fb] flex items-center justify-center p-6">
      <section className="w-full max-w-md bg-white rounded-3xl p-8 shadow-xl shadow-indigo-100/50 border border-slate-100">
        <div className="mb-8"><p className="text-indigo-600 font-bold text-sm">KULIAH PLANNER</p><h1 className="text-3xl font-bold text-slate-900 mt-2">{mode === "login" ? "Selamat datang kembali" : "Buat akun baru"}</h1><p className="text-slate-500 mt-2">Kelola tugas kuliah tanpa kehilangan deadline.</p></div>
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-medium text-slate-700">Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-indigo-500" placeholder="nama@email.com" /></label>
          <label className="block text-sm font-medium text-slate-700">Password<input required minLength={6} type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-indigo-500" placeholder="Minimal 6 karakter" /></label>
          {message && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-700">{message}</p>}
          <button disabled={loading} className="w-full rounded-xl bg-indigo-600 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{loading ? "Memproses..." : mode === "login" ? "Masuk" : "Daftar"}</button>
        </form>
        <button onClick={() => { setMode(mode === "login" ? "signup" : "login"); setMessage(""); }} className="mt-6 w-full text-sm text-indigo-600 hover:underline">{mode === "login" ? "Belum punya akun? Daftar" : "Sudah punya akun? Masuk"}</button>
      </section>
    </main>
  );
}
