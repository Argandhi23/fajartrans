"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, Lock } from "lucide-react";

export default function SimLoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/sim/auth", {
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
    <div className="min-h-screen bg-[#F6F7F5] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-[390px]">
        <div className="bg-white rounded-2xl border border-[#E5E7E3] p-7 shadow-[0_2px_10px_rgba(24,26,23,0.04)]">
          <div className="flex items-center gap-3 mb-6">
            <div className="relative w-10 h-10 shrink-0">
              <Image
                src="/logo.png"
                alt="Fajar Trans Madiun"
                fill
                className="object-contain"
                priority
              />
            </div>
            <div>
              <h1 className="text-base font-semibold text-[#181A17] leading-tight">
                Fajar Trans Madiun
              </h1>
              <p className="text-xs text-[#5C615A] mt-0.5">
                Masuk ke panel operasional internal
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="sim-username"
                className="block text-xs font-medium text-[#373B35] mb-1.5"
              >
                Username
              </label>
              <input
                id="sim-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username"
                className="w-full h-11 rounded-xl border border-[#D6D9D3] bg-white px-3.5 text-sm text-[#181A17] placeholder:text-[#9AA096] focus:border-[#181A17] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="sim-password"
                className="block text-xs font-medium text-[#373B35] mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="sim-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full h-11 rounded-xl border border-[#D6D9D3] bg-white pl-3.5 pr-11 text-sm text-[#181A17] placeholder:text-[#9AA096] focus:border-[#181A17] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#7A8077] hover:text-[#181A17] cursor-pointer"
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
              disabled={submitting}
              className="w-full h-11 rounded-xl bg-[#181A17] hover:bg-[#2C2F2A] disabled:opacity-60 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {submitting ? "Memeriksa..." : "Masuk"}
            </button>
          </form>

          <p className="mt-5 pt-4 border-t border-[#ECEEE9] text-xs text-[#6B7068] leading-relaxed">
            Hanya untuk pemilik dan staf operasional Fajar Trans Madiun.
          </p>
        </div>

        <div className="mt-5 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-[#5C615A] hover:text-[#181A17] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke website Fajar Trans
          </Link>
        </div>
      </div>
    </div>
  );
}
