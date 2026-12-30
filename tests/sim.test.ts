import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDaysToIsoDate,
  buildDashboardSummary,
  buildRecapReport,
  buildWhatsAppReceiptText,
  buildWhatsAppUrl,
  calculateDaysBetween,
  calculateRentalCost,
  createEmptyRentalData,
  deleteArmada,
  deleteSewa,
  exportSewaToCsv,
  getArmadaLiveStatuses,
  getKnownCustomers,
  getPaymentBreakdown,
  importCatalogArmada,
  isValidIsoDate,
  normalizeWhatsAppNumber,
  parseBackupJson,
  recordSewaPayment,
  saveArmada,
  saveSewa,
  serializeBackupJson,
  toggleArmadaKondisi,
  updateSewaStatus,
  validateRentalData,
} from "../src/lib/sim/index";
import {
  authenticateSimUser,
  createSessionToken,
  verifySessionToken,
} from "../src/lib/sim/auth";

describe("Fajar Trans Operasional Rental (/sim)", () => {
  it("starts with all-zero empty data for armada, sewa, dashboard, and recap", () => {
    const empty = createEmptyRentalData("2026-12-30T00:00:00.000Z");
    assert.equal(empty.armada.length, 0);
    assert.equal(empty.sewa.length, 0);

    const dash = buildDashboardSummary(empty, "2026-12-30");
    assert.equal(dash.sedangJalan, 0);
    assert.equal(dash.armadaSiap, 0);
    assert.equal(dash.totalArmada, 0);
    assert.equal(dash.belumLunasNominal, 0);
    assert.equal(dash.belumLunasJumlah, 0);
    assert.equal(dash.uangMasukBulanIni, 0);
    assert.equal(dash.sewaBulanIni, 0);
    assert.equal(dash.jadwalTerdekat.length, 0);
    assert.equal(dash.tagihanAktif.length, 0);

    const recap = buildRecapReport(empty, "ALL");
    assert.equal(recap.totalSewa, 0);
    assert.equal(recap.totalHari, 0);
    assert.equal(recap.totalTagihan, 0);
    assert.equal(recap.uangMasuk, 0);
    assert.equal(recap.sisaTagihan, 0);
    assert.equal(recap.perBulan.length, 0);
    assert.equal(recap.perArmada.length, 0);
  });

  it("handles date validation and arithmetic accurately", () => {
    assert.equal(isValidIsoDate("2026-12-30"), true);
    assert.equal(isValidIsoDate("2026-02-29"), false);
    assert.equal(isValidIsoDate("2024-02-29"), true);
    assert.equal(isValidIsoDate("bad-date"), false);

    assert.equal(calculateDaysBetween("2026-12-30", "2027-01-02"), 3);
    assert.equal(addDaysToIsoDate("2026-12-30", 3), "2027-01-02");
  });

  it("manages armada CRUD, service toggle, delete guard, and idempotent catalog import", () => {
    let data = createEmptyRentalData();

    // Reject invalid armada
    const bad = saveArmada(data, {
      nama: "A",
      kategori: "MPV",
      tipeDefault: "Lepas Kunci",
      tarifHarian: 0,
    });
    assert.equal(bad.ok, false);

    // Create & update armada
    const added = saveArmada(data, {
      nama: "All New Avanza",
      platNomor: "ae 1234 xy",
      kategori: "MPV",
      tipeDefault: "Lepas Kunci",
      tarifHarian: 350000,
    });
    assert.equal(added.ok, true);
    if (!added.ok) return;
    assert.equal(added.data.item.id, "ARM-01");
    assert.equal(added.data.item.platNomor, "AE 1234 XY");
    data = added.data.data;

    // Toggle to Servis and back to Siap
    const servis = toggleArmadaKondisi(data, "ARM-01", "Servis");
    assert.equal(servis.ok, true);
    if (servis.ok) {
      assert.equal(servis.data.armada[0].kondisi, "Servis");
      data = servis.data;
    }

    const siap = toggleArmadaKondisi(data, "ARM-01", "Siap");
    assert.equal(siap.ok, true);
    if (siap.ok) data = siap.data;

    // Catalog import skips existing Avanza and adds remaining units
    const sampleCatalog = [
      { id: "avanza", name: "All New Avanza", price: 350000, duration: "24 Jam" },
      { id: "brio", name: "Brio AT", price: 300000, duration: "24 Jam" },
      { id: "hiace", name: "Hiace Commuter", price: 1200000, duration: "Day + Driver" },
    ];
    const imported1 = importCatalogArmada(data, sampleCatalog);
    assert.equal(imported1.addedCount, 2);
    assert.equal(imported1.data.armada.length, 3);
    const hiace = imported1.data.armada.find((a) => a.nama === "Hiace Commuter");
    assert.equal(hiace?.kategori, "Minibus");
    assert.equal(hiace?.tipeDefault, "Dengan Supir");
    assert.equal(hiace?.platNomor, "");

    // Second import is idempotent (0 added)
    const imported2 = importCatalogArmada(imported1.data, sampleCatalog);
    assert.equal(imported2.addedCount, 0);

    // Delete unused armada succeeds
    const delBrio = deleteArmada(imported1.data, "ARM-02");
    assert.equal(delBrio.ok, true);
    if (delBrio.ok) assert.equal(delBrio.data.armada.length, 2);
  });

  it("manages rental lifecycle, flexible DP/payments, schedule conflicts, and live fleet status", () => {
    let data = createEmptyRentalData();
    const arm = saveArmada(data, {
      nama: "All New Avanza",
      platNomor: "AE 1205 FT",
      kategori: "MPV",
      tipeDefault: "Lepas Kunci",
      tarifHarian: 350000,
    });
    assert.equal(arm.ok, true);
    if (!arm.ok) return;
    data = arm.data.data;

    // Cost formula with tambahan & potongan
    const cost = calculateRentalCost({
      tarifHarian: 350000,
      durasiHari: 3,
      biayaTambahan: 150000,
      diskonNominal: 50000,
    });
    assert.equal(cost.totalBiaya, 1150000);

    // Create Booking with custom DP Rp 200.000
    const created = saveSewa(data, {
      armadaId: "ARM-01",
      namaPenyewa: "Pak Agus",
      noWa: "0812-3456-7890",
      tanggalMulai: "2026-12-30",
      tanggalSelesai: "2027-01-02",
      tipeSewa: "Lepas Kunci",
      biayaTambahan: 150000,
      diskonNominal: 50000,
      jumlahBayar: 200000,
      status: "Booking",
      tujuan: "Telaga Sarangan",
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;
    assert.equal(created.data.item.durasiHari, 3);
    assert.equal(created.data.item.totalBiaya, 1150000);
    assert.equal(created.data.item.jumlahBayar, 200000);
    data = created.data.data;

    const pay1 = getPaymentBreakdown(created.data.item);
    assert.equal(pay1.status, "DP");
    assert.equal(pay1.sisaTagihan, 950000);

    // Overlapping schedule rejected
    const overlap = saveSewa(data, {
      armadaId: "ARM-01",
      namaPenyewa: "Ibu Sari",
      tanggalMulai: "2027-01-01",
      tanggalSelesai: "2027-01-03",
      tipeSewa: "Lepas Kunci",
    });
    assert.equal(overlap.ok, false);

    // Back-to-back booking starting on exact return date is ALLOWED
    const backToBack = saveSewa(data, {
      armadaId: "ARM-01",
      namaPenyewa: "Ibu Sari",
      tanggalMulai: "2027-01-02",
      tanggalSelesai: "2027-01-04",
      tipeSewa: "Lepas Kunci",
      jumlahBayar: 0,
      status: "Booking",
    });
    assert.equal(backToBack.ok, true);
    if (!backToBack.ok) return;
    data = backToBack.data.data;

    // Cannot delete armada while referenced by rentals
    const blockedDelete = deleteArmada(data, "ARM-01");
    assert.equal(blockedDelete.ok, false);

    // Start first rental -> armada live status becomes "Dipakai"
    const started = updateSewaStatus(data, created.data.item.id, "Berjalan");
    assert.equal(started.ok, true);
    if (!started.ok) return;
    data = started.data;

    const liveWhileRunning = getArmadaLiveStatuses(data, "2026-12-30");
    assert.equal(liveWhileRunning[0].statusTampil, "Dipakai");
    assert.equal(liveWhileRunning[0].sewaAktif?.namaPenyewa, "Pak Agus");

    // Record remaining payment -> Lunas
    const paidFull = recordSewaPayment(data, created.data.item.id, 1150000);
    assert.equal(paidFull.ok, true);
    if (!paidFull.ok) return;
    data = paidFull.data;

    // Complete rental -> armada returns to "Siap"
    const finished = updateSewaStatus(data, created.data.item.id, "Selesai");
    assert.equal(finished.ok, true);
    if (!finished.ok) return;
    data = finished.data;
    const liveAfterDone = getArmadaLiveStatuses(data, "2027-01-02");
    assert.equal(liveAfterDone[0].statusTampil, "Siap");

    // Recap identity check: uangMasuk + sisaTagihan === totalTagihan
    const recap = buildRecapReport(data, "ALL");
    assert.equal(recap.totalSewa, 2);
    assert.equal(recap.uangMasuk, 1150000);
    assert.equal(recap.sisaTagihan, 700000);
    assert.equal(recap.uangMasuk + recap.sisaTagihan, recap.totalTagihan);

    // Known customers extracted cleanly
    const customers = getKnownCustomers(data.sewa);
    assert.equal(customers.length, 2);

    // Delete second rental succeeds
    const deleted = deleteSewa(data, backToBack.data.item.id);
    assert.equal(deleted.ok, true);
    if (deleted.ok) assert.equal(deleted.data.sewa.length, 1);
  });

  it("formats WhatsApp receipts, backup JSON, validation, and Excel CSV cleanly", () => {
    let data = createEmptyRentalData();
    const a = saveArmada(data, {
      nama: "Innova Reborn",
      platNomor: "AE 1608 FT",
      kategori: "MPV",
      tipeDefault: "Lepas Kunci",
      tarifHarian: 600000,
    });
    assert.equal(a.ok, true);
    if (!a.ok) return;
    data = a.data.data;

    const s = saveSewa(data, {
      armadaId: a.data.item.id,
      namaPenyewa: "Pak Hendra",
      noWa: "0857-1111-2222",
      tanggalMulai: "2026-12-31",
      tanggalSelesai: "2027-01-02",
      tipeSewa: "Lepas Kunci",
      jumlahBayar: 500000,
      tujuan: "Solo",
    });
    assert.equal(s.ok, true);
    if (!s.ok) return;
    data = s.data.data;

    assert.equal(normalizeWhatsAppNumber("0857-1111-2222"), "6285711112222");
    const text = buildWhatsAppReceiptText(s.data.item, a.data.item);
    assert.ok(text.includes("FAJAR TRANS MADIUN"));
    assert.ok(text.includes("Pak Hendra"));
    assert.ok(text.includes("Innova Reborn (AE 1608 FT)"));
    assert.ok(text.includes("Sisa tagihan"));

    const waUrl = buildWhatsAppUrl("0857-1111-2222", text);
    assert.ok(waUrl.startsWith("https://wa.me/6285711112222?text="));

    // Backup round-trip
    const json = serializeBackupJson(data);
    const restored = parseBackupJson(json);
    assert.equal(restored.ok, true);
    if (restored.ok) {
      assert.equal(restored.data.armada.length, 1);
      assert.equal(restored.data.sewa.length, 1);
    }

    // Corrupt backup rejected
    assert.equal(parseBackupJson("{bad json").ok, false);
    assert.equal(validateRentalData({ armada: [], sewa: [null] }).ok, false);

    // Broken FK in backup rejected
    const broken = JSON.parse(json);
    broken.data.sewa[0].armadaId = "ARM-GHOST";
    assert.equal(parseBackupJson(JSON.stringify(broken)).ok, false);

    // CSV includes UTF-8 BOM and row data
    const csv = exportSewaToCsv(data);
    assert.ok(csv.startsWith("\uFEFF"));
    assert.ok(csv.includes("Pak Hendra"));
    assert.ok(csv.includes("Innova Reborn"));
  });

  it("internal auth only allows the single owner account and verifies signed session tokens", () => {
    const okUser = authenticateSimUser("owner", "OwnerFajar2026!");
    assert.ok(okUser);
    assert.equal(okUser.username, "owner");
    assert.equal(okUser.role, "Owner");

    // Legacy admin/staff accounts and wrong passwords must be rejected
    assert.equal(authenticateSimUser("admin", "FajarTrans2026!"), null);
    assert.equal(authenticateSimUser("staff", "StaffMadiun2026!"), null);
    assert.equal(authenticateSimUser("owner", "wrong-pass"), null);
    assert.equal(authenticateSimUser("unknown", "OwnerFajar2026!"), null);

    const now = Date.now();
    const token = createSessionToken(okUser, now);
    const verified = verifySessionToken(token, now + 1000);
    assert.ok(verified);
    assert.equal(verified.sub, "owner");
    assert.equal(verified.role, "Owner");

    assert.equal(verifySessionToken(`${token}x`, now + 1000), null);
    assert.equal(verifySessionToken(token, now + 13 * 60 * 60 * 1000), null);
  });
});
