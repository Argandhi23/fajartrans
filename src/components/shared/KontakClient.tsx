"use client";

import { useState } from "react";
import { companyInfo, formatRupiah } from "@/lib/data";
import type { Car } from "@/types";
import Reveal from "@/components/shared/Reveal";
import {
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
} from "lucide-react";

export default function KontakClient({ cars }: { cars: Car[] }) {
  const defaultCar =
    cars.find((c) => c.name.toLowerCase().includes("avanza")) ?? cars[0];

  const [selectedCarId, setSelectedCarId] = useState(defaultCar?.id ?? "");
  const [serviceType, setServiceType] = useState<"Lepas Kunci" | "Dengan Supir">(
    "Lepas Kunci"
  );
  const [startDate, setStartDate] = useState("");
  const [durationDays, setDurationDays] = useState("1");
  const [notes, setNotes] = useState("");

  const selectedCar =
    cars.find((c) => c.id === selectedCarId) ?? cars[0];

  const handleOpenWhatsApp = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = [
      "Halo Fajar Trans Madiun, saya ingin cek ketersediaan sewa mobil:",
      selectedCar
        ? `- Unit: ${selectedCar.name} (${formatRupiah(selectedCar.price)}/hari)`
        : null,
      `- Layanan: ${serviceType}`,
      startDate ? `- Tanggal rencana: ${startDate}` : null,
      `- Durasi: ${durationDays} hari`,
      notes.trim() ? `- Catatan: ${notes.trim()}` : null,
      "",
      "Mohon info ketersediaan dan total biayanya ya. Terima kasih.",
    ].filter(Boolean);

    const url = `https://wa.me/${companyInfo.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="bg-white min-h-screen py-10 sm:py-16">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
        {/* Clean Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#E8E7E3] anim-enter">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.85rem] font-bold text-[#141412] tracking-[-0.03em] leading-tight">
              Tanya jadwal unit atau kunjungi garasi kami.
            </h1>
          </div>
          <p className="text-sm text-[#595954] max-w-sm leading-relaxed">
            Admin kami aktif 24 jam via WhatsApp untuk reservasi harian, dinas
            kantor, dan kebutuhan mendadak di area Madiun.
          </p>
        </div>

        {/* Split-Screen Utility Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Interactive WhatsApp Booking Composer */}
          <div className="lg:col-span-6 space-y-5 anim-enter-delay-1">
            <section className="bg-[#F6F6F4] rounded-3xl border border-[#E8E7E3] p-6 sm:p-8">
              <div className="mb-6">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#141412]">
                  Cek Jadwal Cepat via WhatsApp
                </h2>
                <p className="text-xs sm:text-sm text-[#595954] mt-1">
                  Isi rencana sewa di bawah agar pesan langsung tersusun rapi ke
                  WhatsApp admin.
                </p>
              </div>

              <form onSubmit={handleOpenWhatsApp} className="space-y-4">
                <div>
                  <label
                    htmlFor="wa-car"
                    className="block text-xs font-semibold text-[#3B3B37] mb-1.5"
                  >
                    Pilihan Armada
                  </label>
                  <select
                    id="wa-car"
                    value={selectedCarId}
                    onChange={(e) => setSelectedCarId(e.target.value)}
                    className="w-full h-11 rounded-xl border border-[#DDDCD7] bg-white px-3.5 text-sm text-[#141412] focus:border-[#D9820B] focus:outline-none"
                  >
                    {cars.map((car) => {
                      const colorSummary =
                        car.colors && car.colors.length > 0
                          ? ` (${car.colors.map((c) => c.name).join(" / ")})`
                          : car.color
                            ? ` (${car.color})`
                            : "";
                      return (
                        <option key={car.id} value={car.id}>
                          {car.name}
                          {colorSummary} — {formatRupiah(car.price)} (
                          {car.duration})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[#3B3B37] mb-1.5">
                    Jenis Layanan
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(["Lepas Kunci", "Dengan Supir"] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setServiceType(opt)}
                        className={`h-11 rounded-xl text-sm font-semibold border transition-all active:scale-[0.98] cursor-pointer ${
                          serviceType === opt
                            ? "bg-[#141412] text-white border-[#141412]"
                            : "bg-white text-[#4D4C47] border-[#DDDCD7] hover:border-[#141412]"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="wa-date"
                      className="block text-xs font-semibold text-[#3B3B37] mb-1.5"
                    >
                      Tanggal Berangkat
                    </label>
                    <input
                      id="wa-date"
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full h-11 rounded-xl border border-[#DDDCD7] bg-white px-3.5 text-sm text-[#141412] focus:border-[#D9820B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="wa-days"
                      className="block text-xs font-semibold text-[#3B3B37] mb-1.5"
                    >
                      Perkiraan Durasi (Hari)
                    </label>
                    <input
                      id="wa-days"
                      type="number"
                      min={1}
                      max={60}
                      value={durationDays}
                      onChange={(e) => setDurationDays(e.target.value)}
                      className="w-full h-11 rounded-xl border border-[#DDDCD7] bg-white px-3.5 text-sm text-[#141412] focus:border-[#D9820B] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="wa-notes"
                    className="block text-xs font-semibold text-[#3B3B37] mb-1.5"
                  >
                    Tujuan atau Catatan (opsional)
                  </label>
                  <input
                    id="wa-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Contoh: Jemput Stasiun Madiun / butuh invoice kantor"
                    className="w-full h-11 rounded-xl border border-[#DDDCD7] bg-white px-3.5 text-sm text-[#141412] placeholder:text-[#9A9992] focus:border-[#D9820B] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full h-12 rounded-xl bg-[#D9820B] hover:bg-[#BF7006] active:scale-[0.98] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  Kirim Pertanyaan ke WhatsApp
                </button>
              </form>
            </section>

            {/* Direct Contacts */}
            <Reveal delayMs={60}>
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <a
                  href={`https://wa.me/${companyInfo.whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-white rounded-2xl border border-[#E8E7E3] hover:border-[#D9820B]/60 active:scale-[0.98] p-5 flex items-start gap-3.5 transition-all"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#FEF5E4] text-[#B86A00] flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#7A7973]">
                      WhatsApp / Telepon
                    </p>
                    <p className="text-sm font-bold text-[#141412] mt-0.5 tabular-nums">
                      +62 897-7312-135
                    </p>
                  </div>
                </a>

                <a
                  href={`mailto:${companyInfo.email}`}
                  className="bg-white rounded-2xl border border-[#E8E7E3] hover:border-[#D9820B]/60 active:scale-[0.98] p-5 flex items-start gap-3.5 transition-all"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#F6F6F4] text-[#4D4C47] flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#7A7973]">Email</p>
                    <p className="text-sm font-bold text-[#141412] mt-0.5 truncate">
                      {companyInfo.email}
                    </p>
                  </div>
                </a>
              </section>
            </Reveal>
          </div>

          {/* Right: Full-Color Google Maps + Pickup Guide */}
          <div className="lg:col-span-6 space-y-5 anim-enter-delay-2">
            <div className="rounded-3xl overflow-hidden border border-[#E8E7E3] bg-white p-2.5 shadow-[0_6px_24px_rgba(20,20,18,0.04)]">
              <div className="relative w-full h-[360px] sm:h-[430px] rounded-2xl overflow-hidden bg-[#F6F6F4]">
                <iframe
                  title="Lokasi Garasi Fajar Trans Madiun di Google Maps"
                  src="https://maps.google.com/maps?q=9HG3%2BM5%20Tempursari%2C%20Kabupaten%20Madiun%2C%20Jawa%20Timur&t=&z=15&ie=UTF8&iwloc=&output=embed"
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="absolute inset-0 w-full h-full"
                />
              </div>

              <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-[#D9820B] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-[#141412]">
                      Garasi Utama Fajar Trans Madiun
                    </p>
                    <p className="text-xs text-[#595954] leading-relaxed mt-1">
                      Jl. Cemp. Sari, Nongkobener, Tempursari, Kec. Wungu,
                      Kabupaten Madiun, Jawa Timur 63181
                    </p>
                  </div>
                </div>

                <a
                  href="https://maps.google.com/?q=9HG3%2BM5%20Tempursari%2C%20Kabupaten%20Madiun%2C%20Jawa%20Timur"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3.5 rounded-xl border border-[#DDDCD7] bg-[#F6F6F4] hover:bg-[#141412] hover:text-white active:scale-95 text-xs font-semibold text-[#141412] inline-flex items-center gap-1.5 shrink-0 transition-all self-start"
                >
                  Buka Maps
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            <Reveal delayMs={80}>
              <div className="rounded-2xl bg-[#F6F6F4] border border-[#E8E7E3] p-5 flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-white border border-[#E4E3DE] text-[#D9820B] flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#141412]">
                    Jam Operasional &amp; Layanan Antar-Jemput
                  </p>
                  <p className="text-xs sm:text-sm text-[#595954] leading-relaxed">
                    Layanan pemesanan buka 24 jam. Tersedia pengambilan di
                    garasi maupun pengantaran ke Stasiun Madiun, hotel, kantor,
                    atau rumah Anda di area Madiun.
                  </p>
                  <a
                    href={`https://wa.me/${companyInfo.whatsapp}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B86A00] hover:underline pt-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Chat langsung tanpa formulir
                  </a>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </div>
  );
}
