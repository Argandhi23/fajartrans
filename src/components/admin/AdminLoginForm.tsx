"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";

export default function AdminLoginForm({
  configError,
}: {
  configError?: string;
}) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (configError) return;
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Username atau kata sandi tidak sesuai.");
        setSubmitting(false);
        return;
      }
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Silakan coba lagi.");
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6F2] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-[400px]">
        <div className="bg-white rounded-2xl border border-[#E6E3DC] p-7 shadow-[0_6px_28px_rgba(24,23,20,0.05)]">
          <div className="flex items-center gap-3 mb-6">
            <div className="relative w-10 h-10 shrink-0">
              <Image
                src="/logo.png"
                alt="Fajar Trans Madiun"
                fill
                sizes="40px"
                className="object-contain"
                priority
              />
            </div>
            <div>
              <h1 className="text-base font-semibold text-[#1A1916] leading-tight">
                Admin Fajar Trans
              </h1>
              <p className="text-xs text-[#615F58] mt-0.5">
                Panel operasional &amp; invoice internal
              </p>
            </div>
          </div>

          {configError && (
            <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{configError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-username"
                className="block text-xs font-medium text-[#373631] mb-1.5"
              >
                Username
              </label>
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                required
                disabled={Boolean(configError)}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username owner"
                className="w-full h-11 rounded-xl border border-[#D8D4CA] bg-white px-3.5 text-sm text-[#1A1916] placeholder:text-[#9D9A90] focus:border-[#C27200] focus:outline-none disabled:bg-[#F7F6F2]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-[#373631] mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  disabled={Boolean(configError)}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full h-11 rounded-xl border border-[#D8D4CA] bg-white pl-3.5 pr-11 text-sm text-[#1A1916] placeholder:text-[#9D9A90] focus:border-[#C27200] focus:outline-none disabled:bg-[#F7F6F2]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#7A786F] hover:text-[#1A1916] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || Boolean(configError)}
              className="w-full h-11 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] disabled:opacity-60 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4 text-[#F0A500]" />
              {submitting ? "Memeriksa..." : "Masuk ke Panel Admin"}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#EEECE6] flex items-center gap-2 text-xs text-[#6B6961]">
            <ShieldCheck className="w-4 h-4 text-[#C27200] shrink-0" />
            <span>Akses terbatas khusus owner Fajar Trans Madiun.</span>
          </div>
        </div>

        <div className="mt-5 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-[#615F58] hover:text-[#1A1916] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke website Fajar Trans
          </Link>
        </div>
      </div>
    </div>
  );
}
