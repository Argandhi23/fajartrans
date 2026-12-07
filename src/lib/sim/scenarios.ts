import { parseAndVerifyBackupJson, serializeBackupJson } from "./backup";
import {
  cloneDatabase,
  deleteArmada,
  upsertTransaksi,
} from "./database";
import {
  addDaysToIsoDate,
  calculateReservationFormula,
  formatRupiahSim,
  parseIsoDateUtc,
} from "./formula";
import {
  queryFilterTransaksi,
  queryJoinedReservasi,
  verifyFiveManualTransactions,
} from "./queries";
import { generateFinancialSummaryReport } from "./reports";
import { createInitialDatabase } from "./seed";
import type { SimDatabase, TestScenarioResult } from "./types";

function pickUniqueTestCode(db: SimDatabase, preferred: string): string {
  const existing = new Set(db.transaksi.map((t) => t.kode_transaksi));
  if (!existing.has(preferred)) return preferred;
  let seq = 2;
  while (existing.has(`${preferred}-${seq}`)) {
    seq += 1;
  }
  return `${preferred}-${seq}`;
}

function findNonConflictingStart(
  db: SimDatabase,
  kodeArmada: string,
  preferredStart: string,
  durasiHari: number,
  maxStartLimit?: string
): string {
  const isFree = (startIso: string) => {
    const endIso = addDaysToIsoDate(startIso, durasiHari);
    const sMs = parseIsoDateUtc(startIso);
    const eMs = parseIsoDateUtc(endIso);
    return !db.transaksi.some((t) => {
      if (t.kode_armada !== kodeArmada || t.status_transaksi === "Dibatalkan") {
        return false;
      }
      const ts = parseIsoDateUtc(t.tanggal_mulai);
      const te = parseIsoDateUtc(t.tanggal_selesai);
      return sMs < te && ts < eMs;
    });
  };

  if (isFree(preferredStart)) return preferredStart;

  if (maxStartLimit) {
    // Cari mundur dalam bulan yang sama (mis. November 2026)
    for (let offset = 1; offset <= 25; offset += 1) {
      const candidate = addDaysToIsoDate(preferredStart, -offset);
      if (candidate >= maxStartLimit && isFree(candidate)) {
        return candidate;
      }
    }
  }

  for (let offset = 1; offset <= 90; offset += 1) {
    const candidate = addDaysToIsoDate(preferredStart, offset);
    if (isFree(candidate)) return candidate;
  }
  return preferredStart;
}

export interface FormulaCaseCheck {
  kode: string;
  deskripsi: string;
  tarif_harian: number;
  durasi_hari: number;
  biaya_tambahan: number;
  diskon_persen: number;
  ekspektasi_manual: number;
  hasil_formula: number;
  sesuai: boolean;
  rumus: string;
}

export function runThreeFormulaCases(): FormulaCaseCheck[] {
  const cases = [
    {
      kode: "HITUNG-01",
      deskripsi: "City Car Lepas Kunci (Brio MT, 2 hari, tanpa biaya tambahan & diskon)",
      tarif_harian: 300000,
      durasi_hari: 2,
      biaya_tambahan: 0,
      diskon_persen: 0,
      ekspektasi_manual: 600000,
    },
    {
      kode: "HITUNG-02",
      deskripsi: "MPV Keluarga + Jasa Supir (All New Avanza, 3 hari, supir Rp 450.000)",
      tarif_harian: 350000,
      durasi_hari: 3,
      biaya_tambahan: 450000,
      diskon_persen: 0,
      ekspektasi_manual: 1500000,
    },
    {
      kode: "HITUNG-03",
      deskripsi: "Minibus Rombongan Long-Trip (Hiace Commuter, 5 hari, tambahan Rp 200.000, diskon 10%)",
      tarif_harian: 1200000,
      durasi_hari: 5,
      biaya_tambahan: 200000,
      diskon_persen: 10,
      ekspektasi_manual: 5580000, // (1.200.000*5 + 200.000) * 0.9 = 6.200.000 - 620.000 = 5.580.000
    },
  ];

  return cases.map((c) => {
    const res = calculateReservationFormula({
      tarif_harian: c.tarif_harian,
      durasi_hari: c.durasi_hari,
      biaya_tambahan: c.biaya_tambahan,
      diskon_persen: c.diskon_persen,
    });
    return {
      ...c,
      hasil_formula: res.total_biaya,
      sesuai: res.total_biaya === c.ekspektasi_manual,
      rumus: res.rumus_terbaca,
    };
  });
}

/**
 * Menjalankan 5 pemeriksaan integritas sistem pada salinan terisolasi basis data
 * agar tidak mengubah data transaksi aktif pengguna.
 */
export function runAllFiveTestScenarios(
  baseDb: SimDatabase = createInitialDatabase()
): TestScenarioResult[] {
  const results: TestScenarioResult[] = [];

  // === SKENARIO 1: Masukan Transaksi Sah ===
  {
    const sandbox = cloneDatabase(baseDb);
    const beforeCount = sandbox.transaksi.length;
    const targetPlg =
      sandbox.pelanggan.find((p) => p.kode_pelanggan === "PLG-001") ??
      sandbox.pelanggan[0];
    const targetArm =
      sandbox.armada.find((a) => a.kode_armada === "ARM-05") ??
      sandbox.armada[0];
    const targetLyn =
      sandbox.layanan.find((l) => l.kode_layanan === "LYN-03") ??
      sandbox.layanan[0];

    const txCode = pickUniqueTestCode(sandbox, "TRX-UJI-001");
    const startDate = targetArm
      ? findNonConflictingStart(sandbox, targetArm.kode_armada, "2026-12-01", 3)
      : "2026-12-01";
    const endDate = addDaysToIsoDate(startDate, 3);
    const expectedCalc = calculateReservationFormula({
      tarif_harian: targetArm?.tarif_harian ?? 0,
      durasi_hari: 3,
      biaya_tambahan: 450000,
      diskon_persen: 0,
    });

    const insertRes = upsertTransaksi(
      sandbox,
      {
        kode_transaksi: txCode,
        tanggal_pesan: "2026-11-26",
        tanggal_mulai: startDate,
        tanggal_selesai: endDate,
        durasi_hari: 3,
        kode_pelanggan: targetPlg?.kode_pelanggan ?? "PLG-001",
        kode_armada: targetArm?.kode_armada ?? "ARM-05",
        kode_layanan: targetLyn?.kode_layanan ?? "LYN-03",
        biaya_tambahan: 450000,
        diskon_persen: 0,
        status_transaksi: "Dikonfirmasi",
        status_pembayaran: "DP 50%",
        tujuan_wisata: "Telaga Sarangan (Uji Skenario 1)",
        sumber_data: "Input Uji Langsung",
        catatan: "Pengujian otomatis skenario 1.",
      },
      "create"
    );

    let joinedFound = false;
    let joinedSummary = "";
    let afterCount = beforeCount;

    if (insertRes.ok && targetPlg && targetArm) {
      afterCount = insertRes.data.db.transaksi.length;
      const joined = queryJoinedReservasi(insertRes.data.db);
      const row = joined.find((r) => r.kode_transaksi === txCode);
      if (
        row &&
        row.nama_pelanggan === targetPlg.nama_inisial &&
        row.nama_armada === targetArm.nama_armada
      ) {
        joinedFound = true;
        joinedSummary = `Tersimpan (${beforeCount} -> ${afterCount} baris) dan tampil di Query JOIN sebagai ${row.nama_pelanggan} • ${row.nama_armada} • Total ${formatRupiahSim(row.total_biaya)}.`;
      }
    }

    results.push({
      id: 1,
      kode: "UJI-01",
      nama: "Masukan Transaksi Sah (Alur Form -> Tabel -> Query JOIN)",
      tujuan:
        "Memastikan transaksi dengan seluruh kolom wajib & FK valid tersimpan, berelasi dengan master, dan dapat ditampilkan kembali.",
      input_uji:
        `${txCode} | ${targetPlg?.kode_pelanggan ?? "PLG-001"} | ${targetArm?.kode_armada ?? "ARM-05"} (${targetArm?.nama_armada ?? "-"}) | ${targetLyn?.kode_layanan ?? "LYN-03"} | ${startDate} s.d. ${endDate} (3 hari) | Tambahan Rp 450.000`,
      ekspektasi:
        `Transaksi tersimpan, jumlah baris bertambah +1, total = ${formatRupiahSim(expectedCalc.total_biaya)}, dan tampil pada Query JOIN lengkap dengan nama pelanggan & armada.`,
      hasil_aktual: insertRes.ok
        ? joinedSummary || "Tersimpan tetapi relasi JOIN tidak cocok."
        : `Gagal menyimpan: ${insertRes.errors.map((e) => e.message).join("; ")}`,
      passed:
        insertRes.ok &&
        afterCount === beforeCount + 1 &&
        insertRes.data.record.total_biaya === expectedCalc.total_biaya &&
        joinedFound,
      detail_langkah: [
        `Jumlah transaksi sebelum uji: ${beforeCount}`,
        `Status simpan transaksi sah: ${insertRes.ok ? "BERHASIL" : "GAGAL"}`,
        `Verifikasi relasi JOIN (Pelanggan + Armada + Layanan): ${joinedFound ? "COCOK" : "TIDAK COCOK"}`,
      ],
    });
  }

  // === SKENARIO 2: Masukan Tidak Lengkap atau Tidak Sah ===
  {
    const sandbox = cloneDatabase(baseDb);
    const beforeCount = sandbox.transaksi.length;

    const badCaseEmpty = upsertTransaksi(
      sandbox,
      {
        kode_transaksi: "TRX-UJI-BAD-1",
        tanggal_pesan: "2026-11-26",
        tanggal_mulai: "2026-12-05",
        tanggal_selesai: "2026-12-07",
        durasi_hari: 2,
        kode_pelanggan: "PLG-001",
        kode_armada: "ARM-01",
        kode_layanan: "LYN-01",
        biaya_tambahan: 0,
        diskon_persen: 0,
        status_transaksi: "Pending",
        status_pembayaran: "Belum Bayar",
        tujuan_wisata: "", // wajib kosong!
      },
      "create"
    );

    const badCaseOutOfRange = upsertTransaksi(
      sandbox,
      {
        kode_transaksi: "TRX-UJI-BAD-2",
        tanggal_pesan: "2026-11-26",
        tanggal_mulai: "2026-12-10",
        tanggal_selesai: "2026-12-08", // selesai < mulai!
        durasi_hari: 0, // < 1!
        kode_pelanggan: "PLG-001",
        kode_armada: "ARM-01",
        kode_layanan: "LYN-01",
        biaya_tambahan: -50000, // negatif!
        diskon_persen: 50, // > 30%!
        status_transaksi: "Pending",
        status_pembayaran: "Belum Bayar",
        tujuan_wisata: "Madiun",
      },
      "create"
    );

    const bothRejected = !badCaseEmpty.ok && !badCaseOutOfRange.ok;
    const errorCodes = [
      ...(badCaseEmpty.ok ? [] : badCaseEmpty.errors.map((e) => e.code)),
      ...(badCaseOutOfRange.ok
        ? []
        : badCaseOutOfRange.errors.map((e) => e.code)),
    ];

    results.push({
      id: 2,
      kode: "UJI-02",
      nama: "Penolakan Masukan Tidak Lengkap atau di Luar Batas",
      tujuan:
        "Memastikan aturan validasi menolak kolom wajib kosong, durasi 0, tanggal terbalik, biaya negatif, dan diskon >30%.",
      input_uji:
        "Kasus 2A: tujuan_wisata kosong | Kasus 2B: durasi=0, tanggal_selesai < tanggal_mulai, biaya_tambahan=-50.000, diskon=50%",
      ekspektasi:
        "Kedua masukan ditolak sistem dengan kode galat REQUIRED_FIELD & OUT_OF_RANGE, serta tabel tidak berubah.",
      hasil_aktual: bothRejected
        ? `Kedua masukan tidak sah berhasil ditolak (${errorCodes.length} pesan validasi: ${Array.from(new Set(errorCodes)).join(", ")}). Baris tetap ${sandbox.transaksi.length}.`
        : "GALAT: Ada masukan tidak sah yang lolos validasi!",
      passed:
        bothRejected &&
        errorCodes.includes("REQUIRED_FIELD") &&
        errorCodes.includes("OUT_OF_RANGE") &&
        sandbox.transaksi.length === beforeCount,
      detail_langkah: [
        `Kasus 2A (tujuan kosong): ${!badCaseEmpty.ok ? `DITOLAK (${badCaseEmpty.errors[0]?.message})` : "LOLOS"}`,
        `Kasus 2B (nilai di luar batas): ${!badCaseOutOfRange.ok ? `DITOLAK (${badCaseOutOfRange.errors.length} galat terdeteksi)` : "LOLOS"}`,
      ],
    });
  }

  // === SKENARIO 3: Rujukan Data Master Tidak Tersedia (Integritas Referensial) ===
  {
    const sandbox = cloneDatabase(baseDb);
    const badFkInsert = upsertTransaksi(
      sandbox,
      {
        kode_transaksi: "TRX-UJI-FK",
        tanggal_pesan: "2026-11-26",
        tanggal_mulai: "2026-12-12",
        tanggal_selesai: "2026-12-14",
        durasi_hari: 2,
        kode_pelanggan: "PLG-999", // tidak ada!
        kode_armada: "ARM-99", // tidak ada!
        kode_layanan: "LYN-01",
        biaya_tambahan: 0,
        diskon_persen: 0,
        status_transaksi: "Pending",
        status_pembayaran: "Belum Bayar",
        tujuan_wisata: "Uji Integritas Referensial",
      },
      "create"
    );

    const targetRestrictArm =
      sandbox.transaksi.some((t) => t.kode_armada === "ARM-05")
        ? "ARM-05"
        : sandbox.transaksi[0]?.kode_armada ?? "ARM-05";
    const restrictDelete = deleteArmada(sandbox, targetRestrictArm);

    const fkRejected =
      !badFkInsert.ok &&
      badFkInsert.errors.filter((e) => e.code === "FK_VIOLATION").length >= 2;
    const deleteRestricted =
      !restrictDelete.ok &&
      restrictDelete.errors.some((e) => e.code === "FK_RESTRICT");

    results.push({
      id: 3,
      kode: "UJI-03",
      nama: "Penegakan Integritas Referensial (FK Violation & Delete RESTRICT)",
      tujuan:
        "Memastikan kode pelanggan/armada yang tidak terdaftar ditolak dan data master yang sedang dipakai transaksi tidak dapat dihapus.",
      input_uji:
        `Insert FK fiktif (PLG-999 & ARM-99) serta percobaan hapus master armada ${targetRestrictArm} yang masih memiliki transaksi.`,
      ekspektasi:
        `Insert ditolak dengan kode FK_VIOLATION untuk kedua FK; hapus ${targetRestrictArm} ditolak dengan kode FK_RESTRICT.`,
      hasil_aktual:
        fkRejected && deleteRestricted
          ? `Insert FK fiktif ditolak (${!badFkInsert.ok ? badFkInsert.errors.length : 0} galat FK_VIOLATION) dan hapus ${targetRestrictArm} ditolak (FK_RESTRICT).`
          : "GALAT: Aturan integritas referensial tidak sepenuhnya aktif.",
      passed: fkRejected && deleteRestricted,
      detail_langkah: [
        `Uji insert PLG-999 & ARM-99: ${fkRejected ? "DITOLAK (FK_VIOLATION)" : "LOLOS"}`,
        `Uji hapus master ${targetRestrictArm} yang dirujuk transaksi: ${deleteRestricted ? "DITOLAK (FK_RESTRICT)" : "LOLOS"}`,
      ],
    });
  }

  // === SKENARIO 4: Perhitungan Formula Transaksi (3 Kasus Hitung + 5 Transaksi Sumber) ===
  {
    const formulaChecks = runThreeFormulaCases();
    const manualFive = verifyFiveManualTransactions(baseDb);
    const allCasesPass = formulaChecks.every((c) => c.sesuai);
    const allFivePass = manualFive.length === 5 && manualFive.every((m) => m.sesuai);

    results.push({
      id: 4,
      kode: "UJI-04",
      nama: "Ketepatan Perhitungan Formula (3 Kasus Hitung & 5 Transaksi Uji)",
      tujuan:
        "Memastikan formula tarif × durasi + biaya tambahan - diskon identik dengan perhitungan manual tanpa selisih Rupiah.",
      input_uji:
        "3 kasus uji formula (Brio 2h, Avanza+Supir 3h, Hiace 5h Diskon 10%) + pemeriksaan 5 transaksi awal (TRX-2026-001 s.d. 005).",
      ekspektasi:
        "Seluruh 3 kasus hitung (Rp 600.000; Rp 1.500.000; Rp 5.580.000) dan 5 transaksi uji memiliki selisih = Rp 0.",
      hasil_aktual:
        allCasesPass && allFivePass
          ? "Seluruh 3 kasus uji formula dan 5 transaksi sumber cocok 100% dengan perhitungan manual (selisih Rp 0)."
          : "Terdapat ketidaksesuaian antara formula sistem dan perhitungan manual.",
      passed: allCasesPass && allFivePass,
      detail_langkah: [
        ...formulaChecks.map(
          (c) =>
            `${c.kode}: ${c.sesuai ? "COCOK" : "SELISIH"} (${formatRupiahSim(c.hasil_formula)})`
        ),
        `Verifikasi 5 transaksi awal basis data: ${manualFive.filter((m) => m.sesuai).length}/${manualFive.length} cocok.`,
      ],
    });
  }

  // === SKENARIO 5: Rekapitulasi, Report Dinamis & Verifikasi Cadangan (Backup/Restore) ===
  {
    const sandbox = cloneDatabase(baseDb);
    const reportBefore = generateFinancialSummaryReport(sandbox, {
      startDate: "2026-11-01",
      endDate: "2026-11-30",
      label: "November 2026",
    });

    // Tambah transaksi sah baru di bulan November 2026 (default ARM-01 Agya 275k x 2 + 50k = 600.000)
    const novArm =
      sandbox.armada.find((a) => a.kode_armada === "ARM-01") ??
      sandbox.armada[0];
    const novPlg =
      sandbox.pelanggan.find((p) => p.kode_pelanggan === "PLG-002") ??
      sandbox.pelanggan[0];
    const novLyn =
      sandbox.layanan.find((l) => l.kode_layanan === "LYN-01") ??
      sandbox.layanan[0];
    const novCode = pickUniqueTestCode(sandbox, "TRX-UJI-NOV");
    const novStart = novArm
      ? findNonConflictingStart(
          sandbox,
          novArm.kode_armada,
          "2026-11-27",
          2,
          "2026-11-01"
        )
      : "2026-11-27";
    const novEnd = addDaysToIsoDate(novStart, 2);

    const addNov = upsertTransaksi(
      sandbox,
      {
        kode_transaksi: novCode,
        tanggal_pesan: "2026-11-24",
        tanggal_mulai: novStart,
        tanggal_selesai: novEnd,
        durasi_hari: 2,
        kode_pelanggan: novPlg?.kode_pelanggan ?? "PLG-002",
        kode_armada: novArm?.kode_armada ?? "ARM-01",
        kode_layanan: novLyn?.kode_layanan ?? "LYN-01",
        biaya_tambahan: 50000,
        diskon_persen: 0,
        status_transaksi: "Dikonfirmasi",
        status_pembayaran: "Lunas",
        tujuan_wisata: "Uji Pembaruan Report November",
        sumber_data: "Input Uji Langsung",
      },
      "create"
    );

    let deltaMatches = false;
    let backupRestoreOk = false;
    let novAfterTotal = reportBefore.total_pendapatan_terealisasi;
    let expectedAdded = 600000;

    if (addNov.ok) {
      const updatedDb = addNov.data.db;
      const reportAfter = generateFinancialSummaryReport(updatedDb, {
        startDate: "2026-11-01",
        endDate: "2026-11-30",
        label: "November 2026",
      });
      novAfterTotal = reportAfter.total_pendapatan_terealisasi;

      const filteredNov = queryFilterTransaksi(updatedDb, {
        startDate: "2026-11-01",
        endDate: "2026-11-30",
      });
      expectedAdded = addNov.data.record.total_biaya;
      deltaMatches =
        reportAfter.total_pendapatan_terealisasi ===
          reportBefore.total_pendapatan_terealisasi + expectedAdded &&
        reportAfter.total_pendapatan_terealisasi ===
          filteredNov.total_nilai_terealisasi;

      // Uji cadangan JSON (serialize -> parse & verify)
      const backupJson = serializeBackupJson(updatedDb);
      const restored = parseAndVerifyBackupJson(backupJson);
      backupRestoreOk =
        restored.ok &&
        restored.data.summary.checksumValid &&
        restored.data.db.transaksi.length === updatedDb.transaksi.length;
    }

    results.push({
      id: 5,
      kode: "UJI-05",
      nama: "Rekapitulasi Report Dinamis & Pemulihan Cadangan (Backup/Restore)",
      tujuan:
        "Memastikan filter periode & total report langsung menyesuaikan saat transaksi baru ditambahkan serta salinan cadangan JSON dapat dibuka dan terverifikasi.",
      input_uji:
        `Filter November 2026 + tambah ${novCode} senilai ${formatRupiahSim(expectedAdded)}, kemudian ekspor & pulihkan berkas cadangan JSON.`,
      ekspektasi:
        `Total pendapatan Report November naik tepat +${formatRupiahSim(expectedAdded)}, sama persis dengan sum transaksi sumber, dan cadangan JSON lolos checksum + integritas.`,
      hasil_aktual:
        deltaMatches && backupRestoreOk
          ? `Report November naik dari ${formatRupiahSim(reportBefore.total_pendapatan_terealisasi)} menjadi ${formatRupiahSim(novAfterTotal)} (+${formatRupiahSim(expectedAdded)}), cocok dengan Query Filter, dan backup JSON berhasil dipulihkan.`
          : "GALAT: Rekap report dinamis atau pemulihan cadangan gagal diverifikasi.",
      passed: deltaMatches && backupRestoreOk,
      detail_langkah: [
        `Pendapatan November sebelum penambahan: ${formatRupiahSim(reportBefore.total_pendapatan_terealisasi)}`,
        `Pendapatan November sesudah penambahan (+${formatRupiahSim(expectedAdded)}): ${formatRupiahSim(novAfterTotal)}`,
        `Verifikasi cadangan & pemulihan JSON (checksum + PK/FK): ${backupRestoreOk ? "LULUS" : "GAGAL"}`,
      ],
    });
  }

  return results;
}
