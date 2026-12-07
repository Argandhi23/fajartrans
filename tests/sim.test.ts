import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDaysToIsoDate,
  calculateDaysBetween,
  calculateReservationFormula,
  createInitialDatabase,
  deleteArmada,
  deletePelanggan,
  deleteTransaksi,
  exportTableToCsv,
  generateFinancialSummaryReport,
  generateFleetUtilizationAndDecisionsReport,
  generateNextArmadaCode,
  generateNextPelangganCode,
  generateNextTransaksiCode,
  haversineDistanceKm,
  isValidIsoDate,
  parseAndVerifyBackupJson,
  queryFilterTransaksi,
  queryJoinedReservasi,
  queryRekapitulasi,
  resolveFullPeriodConfig,
  runAllFiveTestScenarios,
  runThreeFormulaCases,
  serializeBackupJson,
  suggestDiscountPercent,
  updateTransaksiStatus,
  upsertArmada,
  upsertPelanggan,
  upsertTransaksi,
  validateDatabaseIntegrity,
  verifyFiveManualTransactions,
} from "../src/lib/sim/index";
import {
  authenticateSimUser,
  createSessionToken,
  verifySessionToken,
} from "../src/lib/sim/auth";

describe("SIM Fajar Trans Madiun — Relational Database & Formula Engine", () => {
  it("seed database passes full relational integrity, formula & non-overlap validation", () => {
    const db = createInitialDatabase();
    assert.equal(db.armada.length, 11);
    assert.equal(db.pelanggan.length, 12);
    assert.equal(db.layanan.length, 5);
    assert.equal(db.transaksi.length, 24);
    assert.equal(db.lokasi_gis.length, 8);

    const integrityErrors = validateDatabaseIntegrity(db);
    assert.deepEqual(integrityErrors, []);

    // Verify zero schedule overlap in seed data for active/completed reservations
    const active = db.transaksi.filter(
      (t) => t.status_transaksi !== "Dibatalkan"
    );
    for (let i = 0; i < active.length; i += 1) {
      for (let j = i + 1; j < active.length; j += 1) {
        const a = active[i];
        const b = active[j];
        if (a.kode_armada !== b.kode_armada) continue;
        const overlap =
          a.tanggal_mulai < b.tanggal_selesai &&
          b.tanggal_mulai < a.tanggal_selesai;
        assert.equal(
          overlap,
          false,
          `Seed schedule overlap between ${a.kode_transaksi} and ${b.kode_transaksi}`
        );
      }
    }
  });

  it("date helpers handle valid dates, leap-year/impossible dates, and arithmetic cleanly", () => {
    assert.equal(isValidIsoDate("2026-09-05"), true);
    assert.equal(isValidIsoDate("2026-02-29"), false); // 2026 not leap year
    assert.equal(isValidIsoDate("2024-02-29"), true); // 2024 is leap year
    assert.equal(isValidIsoDate("2026-13-01"), false);
    assert.equal(isValidIsoDate("invalid"), false);

    assert.equal(calculateDaysBetween("2026-09-05", "2026-09-07"), 2);
    assert.equal(calculateDaysBetween("2026-09-29", "2026-10-02"), 3);
    assert.equal(addDaysToIsoDate("2026-09-29", 3), "2026-10-02");
  });

  it("formula engine matches all 3 mandatory calculation cases & 5 seed transactions", () => {
    const threeCases = runThreeFormulaCases();
    assert.equal(threeCases.length, 3);
    for (const c of threeCases) {
      assert.equal(c.sesuai, true, `Formula mismatch on ${c.kode}`);
    }
    assert.equal(threeCases[0].hasil_formula, 600000);
    assert.equal(threeCases[1].hasil_formula, 1500000);
    assert.equal(threeCases[2].hasil_formula, 5580000);

    // Boundary check: 0 duration, 0% discount, suggested discount
    assert.equal(suggestDiscountPercent(4), 0);
    assert.equal(suggestDiscountPercent(5), 10);
    const edgeFormula = calculateReservationFormula({
      tarif_harian: 350000,
      durasi_hari: 1,
      biaya_tambahan: 0,
      diskon_persen: 15,
    });
    assert.equal(edgeFormula.subtotal, 350000);
    assert.equal(edgeFormula.nominal_diskon, 52500);
    assert.equal(edgeFormula.total_biaya, 297500);

    const db = createInitialDatabase();
    const fiveChecks = verifyFiveManualTransactions(db);
    assert.equal(fiveChecks.length, 5);
    assert.equal(
      fiveChecks.every((m) => m.sesuai && m.selisih === 0),
      true
    );
  });

  it("master CRUD enforces PK uniqueness, required fields, and FK RESTRICT on delete", () => {
    const db = createInitialDatabase();
    assert.equal(generateNextArmadaCode(db), "ARM-12");
    assert.equal(generateNextPelangganCode(db), "PLG-013");
    assert.equal(generateNextTransaksiCode(db), "TRX-2026-025");

    // Duplicate PK armada rejected
    const dupArm = upsertArmada(db, { ...db.armada[0] }, "create");
    assert.equal(dupArm.ok, false);
    if (!dupArm.ok) {
      assert.equal(dupArm.errors.some((e) => e.code === "DUPLICATE_PK"), true);
    }

    // Create & delete unreferenced armada succeeds
    const createdArm = upsertArmada(
      db,
      {
        kode_armada: "ARM-12",
        nama_armada: "Innova Zenix Hybrid",
        kategori: "MPV Premium",
        layanan_default: "Lepas Kunci",
        kapasitas_penumpang: 7,
        tarif_harian: 750000,
        status_unit: "Tersedia",
        plat_nomor: "AE 1912 FT",
        sumber_data: "Simulasi Terlabel",
        catatan: "Uji unit baru.",
      },
      "create"
    );
    assert.equal(createdArm.ok, true);
    if (createdArm.ok) {
      assert.equal(createdArm.data.armada.length, 12);
      const delOk = deleteArmada(createdArm.data, "ARM-12");
      assert.equal(delOk.ok, true);
      if (delOk.ok) {
        assert.equal(delOk.data.armada.length, 11);
      }
    }

    // Delete referenced armada fails with FK_RESTRICT
    const delRefArm = deleteArmada(db, "ARM-05");
    assert.equal(delRefArm.ok, false);
    if (!delRefArm.ok) {
      assert.equal(delRefArm.errors[0].code, "FK_RESTRICT");
    }

    // Delete referenced pelanggan fails with FK_RESTRICT
    const delRefPlg = deletePelanggan(db, "PLG-001");
    assert.equal(delRefPlg.ok, false);
    if (!delRefPlg.ok) {
      assert.equal(delRefPlg.errors[0].code, "FK_RESTRICT");
    }

    // Create & update & delete unreferenced pelanggan succeeds
    const createPlg = upsertPelanggan(
      db,
      {
        kode_pelanggan: "PLG-013",
        nama_inisial: "Farhan M. (Anonim)",
        segmen: "Individu",
        kota_asal: "Madiun",
        no_kontak_anonim: "0812-XXXX-1013",
        tanggal_daftar: "2026-11-25",
        sumber_data: "Simulasi Terlabel",
      },
      "create"
    );
    assert.equal(createPlg.ok, true);
    if (createPlg.ok) {
      const delPlg = deletePelanggan(createPlg.data, "PLG-013");
      assert.equal(delPlg.ok, true);
    }
  });

  it("transaction CRUD enforces FK violation, bounds, duration mismatch, and schedule overlap", () => {
    const db = createInitialDatabase();

    // FK violation on nonexistent customer, armada, service
    const badFk = upsertTransaksi(
      db,
      {
        kode_transaksi: "TRX-2026-999",
        tanggal_pesan: "2026-11-25",
        tanggal_mulai: "2026-12-01",
        tanggal_selesai: "2026-12-03",
        durasi_hari: 2,
        kode_pelanggan: "PLG-999",
        kode_armada: "ARM-99",
        kode_layanan: "LYN-99",
        biaya_tambahan: 0,
        diskon_persen: 0,
        status_transaksi: "Pending",
        status_pembayaran: "Belum Bayar",
        tujuan_wisata: "Uji FK",
      },
      "create"
    );
    assert.equal(badFk.ok, false);
    if (!badFk.ok) {
      assert.equal(
        badFk.errors.filter((e) => e.code === "FK_VIOLATION").length,
        3
      );
    }

    // Schedule conflict on ARM-05 (already booked 2026-09-05..2026-09-08 in TRX-2026-002)
    const conflict = upsertTransaksi(
      db,
      {
        kode_transaksi: "TRX-2026-CONFLICT",
        tanggal_pesan: "2026-09-04",
        tanggal_mulai: "2026-09-06",
        tanggal_selesai: "2026-09-09",
        durasi_hari: 3,
        kode_pelanggan: "PLG-002",
        kode_armada: "ARM-05",
        kode_layanan: "LYN-01",
        biaya_tambahan: 0,
        diskon_persen: 0,
        status_transaksi: "Dikonfirmasi",
        status_pembayaran: "DP 50%",
        tujuan_wisata: "Uji Bentrok Jadwal",
      },
      "create"
    );
    assert.equal(conflict.ok, false);
    if (!conflict.ok) {
      assert.equal(
        conflict.errors.some((e) => e.code === "SCHEDULE_CONFLICT"),
        true
      );
    }

    // Duration mismatch (dates span 3 days, durasi says 2)
    const mismatch = upsertTransaksi(
      db,
      {
        kode_transaksi: "TRX-2026-MISMATCH",
        tanggal_pesan: "2026-11-25",
        tanggal_mulai: "2026-12-01",
        tanggal_selesai: "2026-12-04",
        durasi_hari: 2,
        kode_pelanggan: "PLG-001",
        kode_armada: "ARM-01",
        kode_layanan: "LYN-01",
        biaya_tambahan: 0,
        diskon_persen: 0,
        status_transaksi: "Pending",
        status_pembayaran: "Belum Bayar",
        tujuan_wisata: "Uji Durasi Tidak Cocok",
      },
      "create"
    );
    assert.equal(mismatch.ok, false);

    // Status update and delete transaction
    const statusUpd = updateTransaksiStatus(
      db,
      "TRX-2026-024",
      "Dikonfirmasi",
      "DP 50%"
    );
    assert.equal(statusUpd.ok, true);
    if (statusUpd.ok) {
      const updated = statusUpd.data.transaksi.find(
        (t) => t.kode_transaksi === "TRX-2026-024"
      );
      assert.equal(updated?.status_transaksi, "Dikonfirmasi");
      assert.equal(updated?.status_pembayaran, "DP 50%");

      const deleted = deleteTransaksi(statusUpd.data, "TRX-2026-024");
      assert.equal(deleted.ok, true);
      if (deleted.ok) {
        assert.equal(deleted.data.transaksi.length, 23);
      }
    }
  });

  it("all 3 analytical queries & 2 management reports reconcile to the exact Rupiah", () => {
    const db = createInitialDatabase();
    const joined = queryJoinedReservasi(db);
    assert.equal(joined.length, 24);

    const filterAll = queryFilterTransaksi(db, {});
    const rekap = queryRekapitulasi(db, {
      startDate: "2026-09-01",
      endDate: "2026-11-30",
    });
    const report1 = generateFinancialSummaryReport(db, {
      startDate: "2026-09-01",
      endDate: "2026-11-30",
      label: "September–November 2026",
    });
    const report2 = generateFleetUtilizationAndDecisionsReport(db, {
      startDate: "2026-09-01",
      endDate: "2026-11-30",
      label: "September–November 2026",
    });

    // Exact accounting identity checks
    assert.equal(
      report1.total_pendapatan_terealisasi,
      filterAll.total_nilai_terealisasi
    );
    assert.equal(
      report1.total_pembayaran_lunas + report1.total_piutang_dp_belum_bayar,
      report1.total_pendapatan_terealisasi
    );
    const sumByCat = rekap.rekap_per_kategori.reduce(
      (s, r) => s + r.total_pendapatan,
      0
    );
    const sumByMonth = rekap.rekap_per_bulan.reduce(
      (s, r) => s + r.total_pendapatan,
      0
    );
    const sumByService = rekap.rekap_per_layanan.reduce(
      (s, r) => s + r.total_pendapatan,
      0
    );
    const sumByArmada = rekap.utilisasi_per_armada.reduce(
      (s, r) => s + r.total_pendapatan,
      0
    );
    assert.equal(sumByCat, report1.total_pendapatan_terealisasi);
    assert.equal(sumByMonth, report1.total_pendapatan_terealisasi);
    assert.equal(sumByService, report1.total_pendapatan_terealisasi);
    assert.equal(sumByArmada, report1.total_pendapatan_terealisasi);

    assert.equal(report2.rekomendasi_manajemen.length >= 2, true);
    assert.ok(report2.armada_terlaris);
    assert.ok(report2.armada_utilisasi_terendah);
  });

  it("GIS haversine distance and CSV/JSON backup-restore work and catch corrupt/tampered inputs", () => {
    const db = createInitialDatabase();
    const garasi = db.lokasi_gis[0];
    const stasiun = db.lokasi_gis.find((l) => l.kode_lokasi === "GIS-02")!;
    const dist = haversineDistanceKm(
      garasi.latitude,
      garasi.longitude,
      stasiun.latitude,
      stasiun.longitude
    );
    assert.ok(dist > 3 && dist < 8, `Expected ~4.9 km, got ${dist}`);

    // Valid backup & restore
    const json = serializeBackupJson(db, "2026-12-06T10:00:00.000Z");
    const restored = parseAndVerifyBackupJson(json);
    assert.equal(restored.ok, true);
    if (restored.ok) {
      assert.equal(restored.data.summary.checksumValid, true);
      assert.equal(restored.data.summary.recordCounts.transaksi, 24);
    }

    // Corrupt JSON rejected
    const badJson = parseAndVerifyBackupJson("{not valid json");
    assert.equal(badJson.ok, false);

    // Broken FK inside backup JSON rejected
    const brokenObj = JSON.parse(json);
    brokenObj.database.transaksi[0].kode_pelanggan = "PLG-GHOST";
    const badFkBackup = parseAndVerifyBackupJson(JSON.stringify(brokenObj));
    assert.equal(badFkBackup.ok, false);
    if (!badFkBackup.ok) {
      assert.equal(
        badFkBackup.errors.some((e) => e.code === "FK_VIOLATION"),
        true
      );
    }

    // CSV quoting & BOM check
    const csv = exportTableToCsv(
      ["Kode", "Catatan"],
      [["TRX-1", 'Rute "Madiun, Magetan"']]
    );
    assert.ok(csv.startsWith("\uFEFF"));
    assert.ok(csv.includes('"Rute ""Madiun, Magetan"""'));
  });

  it("all 5 mandatory end-to-end test scenarios PASS", () => {
    const scenarios = runAllFiveTestScenarios();
    assert.equal(scenarios.length, 5);
    for (const s of scenarios) {
      assert.equal(
        s.passed,
        true,
        `Scenario ${s.kode} failed: ${s.hasil_aktual}`
      );
    }
  });

  it("validateDatabaseIntegrity safely rejects null rows, domain/enum violations, and schedule overlaps", () => {
    const db = createInitialDatabase();

    // Null row must return structured INVALID_FORMAT without throwing TypeError
    const withNullRow = {
      ...db,
      transaksi: [null as unknown as (typeof db.transaksi)[number]],
    };
    const nullErrs = validateDatabaseIntegrity(withNullRow);
    assert.equal(
      nullErrs.some((e) => e.code === "INVALID_FORMAT"),
      true
    );

    // Invalid enum, negative biaya, out-of-range diskon, invalid date, empty tujuan
    const tampered = createInitialDatabase();
    tampered.armada[0].tarif_harian = -500;
    tampered.transaksi[0].biaya_tambahan = -100;
    tampered.transaksi[0].diskon_persen = 75;
    tampered.transaksi[0].status_transaksi =
      "HACKED" as (typeof tampered.transaksi)[0]["status_transaksi"];
    tampered.transaksi[0].tujuan_wisata = "";
    const tamperedErrs = validateDatabaseIntegrity(tampered);
    assert.equal(
      tamperedErrs.some((e) => e.field.includes("tarif_harian")),
      true
    );
    assert.equal(
      tamperedErrs.some((e) => e.field.includes("biaya_tambahan")),
      true
    );
    assert.equal(
      tamperedErrs.some((e) => e.field.includes("diskon_persen")),
      true
    );
    assert.equal(
      tamperedErrs.some((e) => e.field.includes("status_transaksi")),
      true
    );
    assert.equal(
      tamperedErrs.some((e) => e.field.includes("tujuan_wisata")),
      true
    );

    // Overlapping active bookings inside imported backup must be caught
    const overlapDb = createInitialDatabase();
    overlapDb.transaksi.push({
      ...overlapDb.transaksi[1], // ARM-05 2026-09-05..2026-09-08
      kode_transaksi: "TRX-2026-DUP-SCHED",
      tanggal_mulai: "2026-09-06",
      tanggal_selesai: "2026-09-09",
    });
    const overlapErrs = validateDatabaseIntegrity(overlapDb);
    assert.equal(
      overlapErrs.some((e) => e.code === "SCHEDULE_CONFLICT"),
      true
    );
  });

  it("resolveFullPeriodConfig matches 91-day seed baseline and auto-expands on December inserts, and 5 scenarios survive user edits", () => {
    const db = createInitialDatabase();
    const basePeriod = resolveFullPeriodConfig(db);
    assert.equal(basePeriod.startDate, "2026-09-01");
    assert.equal(basePeriod.endDate, "2026-11-30");
    const baseReport = generateFleetUtilizationAndDecisionsReport(
      db,
      basePeriod
    );
    assert.equal(baseReport.jumlah_hari_periode, 91);
    assert.equal(baseReport.armada_terlaris?.utilisasi_persen, 14.3);

    // Simulate user editing PLG-001 name and inserting transactions on Dec 1 (ARM-05) & Nov 27 (ARM-01)
    let modified = createInitialDatabase();
    const renamePlg = upsertPelanggan(
      modified,
      { ...modified.pelanggan[0], nama_inisial: "Budi Santoso Edited" },
      "update"
    );
    assert.equal(renamePlg.ok, true);
    if (renamePlg.ok) modified = renamePlg.data;

    const addDec = upsertTransaksi(
      modified,
      {
        kode_transaksi: "TRX-2026-025",
        tanggal_pesan: "2026-11-26",
        tanggal_mulai: "2026-12-01",
        tanggal_selesai: "2026-12-04",
        durasi_hari: 3,
        kode_pelanggan: "PLG-001",
        kode_armada: "ARM-05",
        kode_layanan: "LYN-03",
        biaya_tambahan: 450000,
        diskon_persen: 0,
        status_transaksi: "Dikonfirmasi",
        status_pembayaran: "DP 50%",
        tujuan_wisata: "Telaga Sarangan",
      },
      "create"
    );
    assert.equal(addDec.ok, true);
    if (addDec.ok) modified = addDec.data.db;

    const addNov27 = upsertTransaksi(
      modified,
      {
        kode_transaksi: "TRX-2026-026",
        tanggal_pesan: "2026-11-24",
        tanggal_mulai: "2026-11-27",
        tanggal_selesai: "2026-11-29",
        durasi_hari: 2,
        kode_pelanggan: "PLG-002",
        kode_armada: "ARM-01",
        kode_layanan: "LYN-01",
        biaya_tambahan: 0,
        diskon_persen: 0,
        status_transaksi: "Dikonfirmasi",
        status_pembayaran: "Lunas",
        tujuan_wisata: "Kota Madiun",
      },
      "create"
    );
    assert.equal(addNov27.ok, true);
    if (addNov27.ok) modified = addNov27.data.db;

    // Period auto-expands to include December
    const expandedPeriod = resolveFullPeriodConfig(modified);
    assert.equal(expandedPeriod.endDate, "2026-12-31");

    // All 5 scenarios must STILL pass on modified DB!
    const scenarios = runAllFiveTestScenarios(modified);
    for (const s of scenarios) {
      assert.equal(
        s.passed,
        true,
        `Scenario ${s.kode} failed on modified DB: ${s.hasil_aktual}`
      );
    }
  });

  it("internal SIM auth authenticates valid users, rejects bad credentials, and verifies signed tokens", () => {
    const okUser = authenticateSimUser("admin", "FajarTrans2026!");
    assert.ok(okUser);
    assert.equal(okUser.username, "admin");

    assert.equal(authenticateSimUser("admin", "wrong-pass"), null);
    assert.equal(authenticateSimUser("unknown", "FajarTrans2026!"), null);
    assert.equal(authenticateSimUser("", ""), null);

    const now = Date.now();
    const token = createSessionToken(okUser, now);
    const verified = verifySessionToken(token, now + 1000);
    assert.ok(verified);
    assert.equal(verified.sub, "admin");
    assert.equal(verified.role, "Administrator");

    // Tampered token rejected
    assert.equal(verifySessionToken(`${token}tamper`, now + 1000), null);
    // Expired token rejected (after 13 hours)
    assert.equal(verifySessionToken(token, now + 13 * 60 * 60 * 1000), null);
  });
});
