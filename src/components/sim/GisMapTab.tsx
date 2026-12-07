"use client";

import { useState } from "react";
import { haversineDistanceKm } from "@/lib/sim";
import type {
  GisLocationCategory,
  LokasiGisRecord,
  SimDatabase,
} from "@/lib/sim";
import { ExternalLink, MapPin } from "lucide-react";

interface GisMapTabProps {
  db: SimDatabase;
}

const CATEGORIES: Array<GisLocationCategory | "SEMUA"> = [
  "SEMUA",
  "Objek Utama",
  "Hub Transportasi",
  "Akses Tol & Logistik",
  "Destinasi Wisata",
  "Fasilitas Penunjang",
];

const PIN_COLOR: Record<GisLocationCategory, string> = {
  "Objek Utama": "#d97706",
  "Hub Transportasi": "#0284c7",
  "Akses Tol & Logistik": "#7c3aed",
  "Destinasi Wisata": "#059669",
  "Fasilitas Penunjang": "#dc2626",
};

export default function GisMapTab({ db }: GisMapTabProps) {
  const [selectedCategory, setSelectedCategory] = useState<
    GisLocationCategory | "SEMUA"
  >("SEMUA");
  const [selectedCode, setSelectedCode] = useState<string>(
    db.lokasi_gis[0]?.kode_lokasi ?? "GIS-01"
  );

  const origin =
    db.lokasi_gis.find((l) => l.kategori === "Objek Utama") ?? db.lokasi_gis[0];

  if (!origin) {
    return (
      <div className="bg-white rounded-xl border border-neutral-200 p-8 text-center space-y-2">
        <MapPin className="w-6 h-6 text-neutral-400 mx-auto" />
        <p className="text-sm font-semibold text-neutral-900">
          Data Lokasi Belum Tersedia
        </p>
        <p className="text-xs text-neutral-500">
          Pulihkan data cadangan atau reset data pada menu Sistem &amp; Data.
        </p>
      </div>
    );
  }

  const visibleLocations = db.lokasi_gis.filter(
    (loc) => selectedCategory === "SEMUA" || loc.kategori === selectedCategory
  );

  const selectedLocation: LokasiGisRecord =
    db.lokasi_gis.find((l) => l.kode_lokasi === selectedCode) ?? origin;

  const SVG_W = 680;
  const SVG_H = 390;
  const lats = db.lokasi_gis.map((l) => l.latitude);
  const lngs = db.lokasi_gis.map((l) => l.longitude);
  const minLat = Math.min(...lats) - 0.024;
  const maxLat = Math.max(...lats) + 0.024;
  const minLng = Math.min(...lngs) - 0.035;
  const maxLng = Math.max(...lngs) + 0.035;

  const project = (lat: number, lng: number) => {
    const x = ((lng - minLng) / Math.max(0.001, maxLng - minLng)) * 560 + 55;
    const y = ((maxLat - lat) / Math.max(0.001, maxLat - minLat)) * 290 + 48;
    return { x, y };
  };

  const formatShortMapLabel = (loc: LokasiGisRecord) => {
    const clean = loc.nama_lokasi.split("(")[0].split("&")[0].trim();
    const shortName = clean.length > 26 ? `${clean.slice(0, 25)}…` : clean;
    return `${loc.kode_lokasi}: ${shortName}`;
  };

  type LabelLayout = {
    loc: LokasiGisRecord;
    pos: { x: number; y: number };
    side: "left" | "right";
    labelX: number;
    labelY: number;
    text: string;
  };

  const layoutLabels = (locs: LokasiGisRecord[]): LabelLayout[] => {
    const items: LabelLayout[] = locs.map((loc) => {
      const pos = project(loc.latitude, loc.longitude);
      const side: "left" | "right" = pos.x < 340 ? "right" : "left";
      return {
        loc,
        pos,
        side,
        labelX: side === "left" ? pos.x - 14 : pos.x + 14,
        labelY: pos.y,
        text: formatShortMapLabel(loc),
      };
    });

    const MIN_GAP = 24;
    const TOP_BOUND = 34;
    const BOTTOM_BOUND = SVG_H - 22;

    for (const side of ["left", "right"] as const) {
      const group = items
        .filter((it) => it.side === side)
        .sort((a, b) => a.pos.y - b.pos.y);

      for (let i = 0; i < group.length; i += 1) {
        if (i === 0) {
          group[i].labelY = Math.max(TOP_BOUND, group[i].pos.y);
        } else {
          group[i].labelY = Math.max(
            group[i].pos.y,
            group[i - 1].labelY + MIN_GAP
          );
        }
      }

      for (let i = group.length - 1; i >= 0; i -= 1) {
        if (i === group.length - 1) {
          group[i].labelY = Math.min(BOTTOM_BOUND, group[i].labelY);
        } else {
          group[i].labelY = Math.min(
            group[i].labelY,
            group[i + 1].labelY - MIN_GAP
          );
        }
      }
    }

    return items;
  };

  const markerLayouts = layoutLabels(visibleLocations);
  const originPos = project(origin.latitude, origin.longitude);
  const selectedDistance = haversineDistanceKm(
    origin.latitude,
    origin.longitude,
    selectedLocation.latitude,
    selectedLocation.longitude
  );
  const estimatedMinutes =
    selectedDistance === 0 ? 0 : Math.max(4, Math.round(selectedDistance * 2.1));

  const mapEmbedUrl = `https://maps.google.com/maps?q=${selectedLocation.latitude},${selectedLocation.longitude}&t=&z=13&ie=UTF8&iwloc=&output=embed`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900 tracking-tight">
            Peta Lokasi &amp; Titik Jemput
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Koordinat garasi utama serta {db.lokasi_gis.length - 1} titik hub
            transportasi dan destinasi Madiun–Magetan.
          </p>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              selectedCategory === cat
                ? "bg-neutral-900 text-white border-neutral-900"
                : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
            }`}
          >
            {cat === "SEMUA" ? "Semua Kategori" : cat}
          </button>
        ))}
      </div>

      {/* Interactive Plot + Google Maps */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-xl border border-neutral-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-neutral-900">
              Peta Koordinat &amp; Radius dari Garasi
            </h2>
            <span className="text-[11px] text-neutral-500">
              Klik titik untuk detail
            </span>
          </div>

          <div className="rounded-lg bg-neutral-50 border border-neutral-200 overflow-hidden">
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="w-full h-auto block"
              role="img"
              aria-label="Peta koordinat garasi dan titik layanan Fajar Trans Madiun"
            >
              {[65, 130, 195, 260, 325].map((y) => (
                <line
                  key={`h-${y}`}
                  x1="0"
                  y1={y}
                  x2={SVG_W}
                  y2={y}
                  stroke="#e5e5e5"
                  strokeDasharray="4 4"
                />
              ))}
              {[110, 220, 330, 440, 550].map((x) => (
                <line
                  key={`v-${x}`}
                  x1={x}
                  y1="0"
                  x2={x}
                  y2={SVG_H}
                  stroke="#e5e5e5"
                  strokeDasharray="4 4"
                />
              ))}

              {/* Distance line from garage to selected */}
              {selectedLocation.kode_lokasi !== origin.kode_lokasi &&
                (() => {
                  const destPos = project(
                    selectedLocation.latitude,
                    selectedLocation.longitude
                  );
                  return (
                    <line
                      x1={originPos.x}
                      y1={originPos.y}
                      x2={destPos.x}
                      y2={destPos.y}
                      stroke="#d97706"
                      strokeWidth="2"
                      strokeDasharray="5 4"
                    />
                  );
                })()}

              {/* Pins & anti-overlap labels */}
              {markerLayouts.map((item) => {
                const { loc, pos, side, labelX, labelY, text } = item;
                const isSelected =
                  loc.kode_lokasi === selectedLocation.kode_lokasi;
                const isOrigin = loc.kode_lokasi === origin.kode_lokasi;
                const color = PIN_COLOR[loc.kategori];
                const estW = Math.min(200, Math.max(92, text.length * 6.3 + 14));
                const rectX = side === "left" ? labelX - estW : labelX;

                return (
                  <g
                    key={loc.kode_lokasi}
                    onClick={() => setSelectedCode(loc.kode_lokasi)}
                    className="cursor-pointer"
                  >
                    <line
                      x1={pos.x}
                      y1={pos.y}
                      x2={labelX}
                      y2={labelY}
                      stroke={isSelected ? "#d97706" : "#a3a3a3"}
                      strokeWidth={isSelected ? 1.5 : 1}
                    />
                    {isSelected && (
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r="13"
                        fill={color}
                        opacity="0.18"
                      />
                    )}
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={isOrigin ? 7.5 : isSelected ? 6.5 : 5}
                      fill={color}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <rect
                      x={rectX}
                      y={labelY - 10}
                      width={estW}
                      height={19}
                      rx={5}
                      fill={isSelected ? "#171717" : "#ffffff"}
                      stroke={isSelected ? "#171717" : "#d4d4d4"}
                      strokeWidth="1"
                    />
                    <text
                      x={side === "left" ? labelX - 6 : labelX + 6}
                      y={labelY + 3.5}
                      textAnchor={side === "left" ? "end" : "start"}
                      fill={isSelected ? "#ffffff" : "#262626"}
                      fontSize="10"
                      fontWeight={isSelected || isOrigin ? "600" : "500"}
                    >
                      {text}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Selected Location Card + Map Embed */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-neutral-200 p-5 flex flex-col gap-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-neutral-500">
                {selectedLocation.kode_lokasi} &middot;{" "}
                {selectedLocation.kategori}
              </span>
              <a
                href={selectedLocation.tautan_maps}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-neutral-700 hover:text-neutral-950 inline-flex items-center gap-1"
              >
                Google Maps
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <h3 className="text-sm font-semibold text-neutral-900 mt-1">
              {selectedLocation.nama_lokasi}
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              {selectedLocation.alamat}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg bg-neutral-50 border border-neutral-200/80 p-2.5">
              <p className="text-[10px] text-neutral-500">Jarak Garasi</p>
              <p className="font-semibold text-neutral-900 tabular-nums mt-0.5">
                {selectedDistance === 0 ? "0 km" : `±${selectedDistance} km`}
              </p>
            </div>
            <div className="rounded-lg bg-neutral-50 border border-neutral-200/80 p-2.5">
              <p className="text-[10px] text-neutral-500">Est. Tempuh</p>
              <p className="font-semibold text-neutral-900 tabular-nums mt-0.5">
                {estimatedMinutes === 0 ? "Titik Awal" : `±${estimatedMinutes} mnt`}
              </p>
            </div>
            <div className="rounded-lg bg-neutral-50 border border-neutral-200/80 p-2.5">
              <p className="text-[10px] text-neutral-500">Koordinat</p>
              <p className="font-mono text-[10px] font-medium text-neutral-800 mt-0.5 truncate">
                {selectedLocation.latitude.toFixed(4)},{" "}
                {selectedLocation.longitude.toFixed(4)}
              </p>
            </div>
          </div>

          <p className="text-xs text-neutral-600 leading-relaxed">
            {selectedLocation.kegunaan_operasional}
          </p>

          <div className="flex-1 min-h-[190px] rounded-lg overflow-hidden border border-neutral-200 bg-neutral-100">
            <iframe
              src={mapEmbedUrl}
              title={selectedLocation.nama_lokasi}
              width="100%"
              height="100%"
              style={{ border: 0, minHeight: "190px" }}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      </div>

      {/* Location Directory Table */}
      <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-100">
          <h2 className="text-sm font-semibold text-neutral-900">
            Daftar Titik Lokasi ({visibleLocations.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-100 text-neutral-500 bg-neutral-50/60">
                <th className="py-2.5 pl-5 pr-3 font-medium">Kode</th>
                <th className="py-2.5 pr-3 font-medium">Lokasi</th>
                <th className="py-2.5 pr-3 font-medium">Kategori</th>
                <th className="py-2.5 pr-3 text-right font-medium">Jarak</th>
                <th className="py-2.5 pr-5 font-medium">Fungsi Operasional</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {visibleLocations.map((loc) => {
                const dist = haversineDistanceKm(
                  origin.latitude,
                  origin.longitude,
                  loc.latitude,
                  loc.longitude
                );
                const isSelected =
                  loc.kode_lokasi === selectedLocation.kode_lokasi;
                return (
                  <tr
                    key={loc.kode_lokasi}
                    onClick={() => setSelectedCode(loc.kode_lokasi)}
                    className={`cursor-pointer ${
                      isSelected ? "bg-amber-50/60" : "hover:bg-neutral-50"
                    }`}
                  >
                    <td className="py-2.5 pl-5 pr-3 font-mono font-medium text-neutral-900 whitespace-nowrap">
                      {loc.kode_lokasi}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-neutral-900">
                      {loc.nama_lokasi}
                    </td>
                    <td className="py-2.5 pr-3 text-neutral-600">
                      {loc.kategori}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-neutral-700 whitespace-nowrap">
                      {dist === 0 ? "0 km" : `±${dist} km`}
                    </td>
                    <td className="py-2.5 pr-5 text-neutral-600">
                      {loc.kegunaan_operasional}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
