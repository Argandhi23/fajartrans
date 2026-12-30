import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDaysToIsoDate,
  addMonthsToIsoDate,
  buildDashboardSummary,
  buildKontrakWhatsAppText,
  buildRecapReport,
  buildWhatsAppReceiptText,
  buildWhatsAppUrl,
  calculateDaysBetween,
  calculateRentalCost,
  createEmptyRentalData,
  deleteArmada,
  deleteKontrak,
  deleteSewa,
  exportSewaToCsv,
  getArmadaLiveStatuses,
  getKnownCustomers,
  getPaymentBreakdown,
  importCatalogArmada,
  isValidIsoDate,
  isValidTimeHm,
  normalizeWhatsAppNumber,
  parseBackupJson,
  recordKontrakPayment,
  recordSewaPayment,
  saveArmada,
  saveKontrak,
  saveSewa,
  serializeBackupJson,
  toggleArmadaKondisi,
  updateKontrakStatus,
  updateSewaStatus,
  validateRentalData,
} from "../src/lib/sim/index";
import {
  authenticateSimUser,
  createSessionToken,
  verifySessionToken,
} from "../src/lib/sim/auth";

describe("Fajar Trans Operasional Rental (/sim)", () => {
  it("starts with all-zero empty data for armada, sewa, kontrak, dashboard, and recap", () => {
    const empty = createEmptyRentalData("2026-12-30T00:00:00.000Z");
    assert.equal(empty.armada.length, 0);
    assert.equal(empty.sewa.length, 0);
    assert.equal(empty.kontrak.length, 0);

    const dash = buildDashboardSummary(empty, "2026-12-30");
    assert.equal(dash.sedangJalan, 0);
    assert.equal(dash.unitKontrak, 0);
    assert.equal(dash.armadaSiap, 0);
    assert.equal(dash.totalArmada, 0);
    assert.equal(dash.belumLunasNominal, 0);
    assert.equal(dash.belumLunasJumlah, 0);
    assert.equal(dash.uangMasukBulanIni, 0);
    assert.equal(dash.sewaBulanIni, 0);
    assert.equal(dash.jadwalTerdekat.length, 0);
    assert.equal(dash.kontrakAktifList.length, 0);
    assert.equal(dash.tagihanAktif.length, 0);

    const recap = buildRecapReport(empty, "ALL");
    assert.equal(recap.totalSewa, 0);
    assert.equal(recap.kontrakAktifCount, 0);
    assert.equal(recap.gabunganUangMasuk, 0);
    assert.equal(recap.gabunganSisaTagihan, 0);
    assert.equal(recap.perBulan.length, 0);
    assert.equal(recap.perArmada.length, 0);
  });

  it("handles date, month, and time validation/arithmetic accurately", () => {
    assert.equal(isValidIsoDate("2026-12-30"), true);
    assert.equal(isValidIsoDate("2026-02-29"), false);
    assert.equal(isValidIsoDate("2024-02-29"), true);
    assert.equal(isValidIsoDate("bad-date"), false);

    assert.equal(isValidTimeHm("08:00"), true);
    assert.equal(isValidTimeHm("23:59"), true);
    assert.equal(isValidTimeHm("24:00"), false);
    assert.equal(isValidTimeHm("8:00"), false);

    assert.equal(calculateDaysBetween("2026-12-30", "2027-01-02"), 3);
    assert.equal(addDaysToIsoDate("2026-12-30", 3), "2027-01-02");
    assert.equal(addMonthsToIsoDate("2026-01-31", 1), "2026-02-28");
    assert.equal(addMonthsToIsoDate("2026-12-30", 6), "2027-06-30");
  });

  it("manages armada CRUD, service toggle, delete guard, and idempotent catalog import", () => {
    let data = createEmptyRentalData();

    const bad = saveArmada(data, {
      nama: "A",
      kategori: "MPV",
      tipeDefault: "Lepas Kunci",
      tarifHarian: 0,
    });
    assert.equal(bad.ok, false);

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

    const servis = toggleArmadaKondisi(data, "ARM-01", "Servis");
    assert.equal(servis.ok, true);
    if (servis.ok) {
      assert.equal(servis.data.armada[0].kondisi, "Servis");
      data = servis.data;
    }

    const siap = toggleArmadaKondisi(data, "ARM-01", "Siap");
    assert.equal(siap.ok, true);
    if (siap.ok) data = siap.data;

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

    const imported2 = importCatalogArmada(imported1.data, sampleCatalog);
    assert.equal(imported2.addedCount, 0);

    const delBrio = deleteArmada(imported1.data, "ARM-02");
    assert.equal(delBrio.ok, true);
    if (delBrio.ok) assert.equal(delBrio.data.armada.length, 2);
  });

  it("supports departure/return times, same-day trips, time-aware conflict checks, and live fleet status", () => {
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

    const cost = calculateRentalCost({
      tarifHarian: 350000,
      durasiHari: 3,
      biayaTambahan: 150000,
      diskonNominal: 50000,
    });
    assert.equal(cost.totalBiaya, 1150000);

    // Same-day invalid time order rejected
    const badTime = saveSewa(data, {
      armadaId: "ARM-01",
      namaPenyewa: "Pak Joko",
      tanggalMulai: "2026-12-29",
      jamMulai: "18:00",
      tanggalSelesai: "2026-12-29",
      jamSelesai: "14:00",
      tipeSewa: "Lepas Kunci",
    });
    assert.equal(badTime.ok, false);

    // Same-day morning trip (07:00 - 12:00) succeeds
    const morningTrip = saveSewa(data, {
      armadaId: "ARM-01",
      namaPenyewa: "Pak Joko",
      tanggalMulai: "2026-12-29",
      jamMulai: "07:00",
      tanggalSelesai: "2026-12-29",
      jamSelesai: "12:00",
      tipeSewa: "Lepas Kunci",
      jumlahBayar: 350000,
      status: "Booking",
    });
    assert.equal(morningTrip.ok, true);
    if (!morningTrip.ok) return;
    assert.equal(morningTrip.data.item.durasiHari, 1);
    assert.equal(morningTrip.data.item.jamMulai, "07:00");
    assert.equal(morningTrip.data.item.jamSelesai, "12:00");
    data = morningTrip.data.data;

    // Overlapping hour (11:00 - 16:00) rejected
    const hourConflict = saveSewa(data, {
      armadaId: "ARM-01",
      namaPenyewa: "Ibu Rina",
      tanggalMulai: "2026-12-29",
      jamMulai: "11:00",
      tanggalSelesai: "2026-12-29",
      jamSelesai: "16:00",
      tipeSewa: "Lepas Kunci",
    });
    assert.equal(hourConflict.ok, false);

    // Non-overlapping afternoon trip on same day (13:00 - 20:00) allowed!
    const afternoonTrip = saveSewa(data, {
      armadaId: "ARM-01",
      namaPenyewa: "Ibu Rina",
      tanggalMulai: "2026-12-29",
      jamMulai: "13:00",
      tanggalSelesai: "2026-12-29",
      jamSelesai: "20:00",
      tipeSewa: "Lepas Kunci",
      jumlahBayar: 100000,
      status: "Booking",
    });
    assert.equal(afternoonTrip.ok, true);
    if (!afternoonTrip.ok) return;
    data = afternoonTrip.data.data;

    // Multi-day booking with custom departure/return hours & flexible DP
    const multiDay = saveSewa(data, {
      armadaId: "ARM-01",
      namaPenyewa: "Pak Agus",
      noWa: "0812-3456-7890",
      tanggalMulai: "2026-12-30",
      jamMulai: "06:30",
      tanggalSelesai: "2027-01-02",
      jamSelesai: "18:30",
      tipeSewa: "Lepas Kunci",
      biayaTambahan: 150000,
      diskonNominal: 50000,
      jumlahBayar: 200000,
      status: "Booking",
      tujuan: "Telaga Sarangan",
    });
    assert.equal(multiDay.ok, true);
    if (!multiDay.ok) return;
    data = multiDay.data.data;

    const pay1 = getPaymentBreakdown(multiDay.data.item);
    assert.equal(pay1.status, "DP");
    assert.equal(pay1.sisaTagihan, 950000);

    // Cannot delete armada while referenced by rentals
    assert.equal(deleteArmada(data, "ARM-01").ok, false);

    // Start rental -> live status becomes "Dipakai"
    const started = updateSewaStatus(data, multiDay.data.item.id, "Berjalan");
    assert.equal(started.ok, true);
    if (!started.ok) return;
    data = started.data;
    assert.equal(
      getArmadaLiveStatuses(data, "2026-12-30")[0].statusTampil,
      "Dipakai"
    );

    // Record payment -> Lunas & complete -> Siap
    const paid = recordSewaPayment(data, multiDay.data.item.id, 1150000);
    assert.equal(paid.ok, true);
    if (!paid.ok) return;
    data = paid.data;

    const done = updateSewaStatus(data, multiDay.data.item.id, "Selesai");
    assert.equal(done.ok, true);
    if (!done.ok) return;
    data = done.data;
    assert.equal(
      getArmadaLiveStatuses(data, "2027-01-02")[0].statusTampil,
      "Siap"
    );

    const customers = getKnownCustomers(data.sewa);
    assert.equal(customers.length, 3);

    const deleted = deleteSewa(data, afternoonTrip.data.item.id);
    assert.equal(deleted.ok, true);
    if (deleted.ok) assert.equal(deleted.data.sewa.length, 2);
  });

  it("manages unit contracts (Kontrak), blocks conflicting rentals, and updates Armada/Dashboard/Recap", () => {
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

    // Create 6-month active contract
    const kontrak = saveKontrak(data, {
      armadaId: "ARM-01",
      namaPihak: "PT Karya Proyek Madiun",
      picNama: "Pak Darmawan",
      noWa: "0813-2222-3333",
      tanggalMulai: "2026-12-01",
      tanggalSelesai: "2027-06-01",
      durasiBulan: 6,
      tarifBulanan: 5000000,
      jumlahBayar: 5000000,
      status: "Aktif",
      catatan: "Bayar tiap tgl 1",
    });
    assert.equal(kontrak.ok, true);
    if (!kontrak.ok) return;
    assert.equal(kontrak.data.item.totalNilai, 30000000);
    data = kontrak.data.data;

    // Armada live status automatically shows "Kontrak"
    const live = getArmadaLiveStatuses(data, "2026-12-30")[0];
    assert.equal(live.statusTampil, "Kontrak");
    assert.equal(live.kontrakAktif?.namaPihak, "PT Karya Proyek Madiun");

    // Dashboard tracks unitKontrak and excludes it from armadaSiap
    const dash = buildDashboardSummary(data, "2026-12-30");
    assert.equal(dash.unitKontrak, 1);
    assert.equal(dash.armadaSiap, 0);
    assert.equal(dash.kontrakAktifList.length, 1);

    // Daily rental during active contract period is blocked
    const blockedRental = saveSewa(data, {
      armadaId: "ARM-01",
      namaPenyewa: "Pak Budi",
      tanggalMulai: "2027-01-10",
      jamMulai: "08:00",
      tanggalSelesai: "2027-01-12",
      jamSelesai: "08:00",
      tipeSewa: "Lepas Kunci",
    });
    assert.equal(blockedRental.ok, false);

    // Second overlapping active contract on same unit is blocked
    const dupContract = saveKontrak(data, {
      armadaId: "ARM-01",
      namaPihak: "PT Lain",
      tanggalMulai: "2027-03-01",
      tanggalSelesai: "2027-09-01",
      durasiBulan: 6,
      tarifBulanan: 4500000,
      status: "Aktif",
    });
    assert.equal(dupContract.ok, false);

    // Cannot delete armada while referenced by contract
    assert.equal(deleteArmada(data, "ARM-01").ok, false);

    // Record another monthly payment (+5 jt -> 10 jt)
    const payUpd = recordKontrakPayment(data, kontrak.data.item.id, 10000000);
    assert.equal(payUpd.ok, true);
    if (!payUpd.ok) return;
    data = payUpd.data;

    // Recap includes contract revenue accurately
    const recap = buildRecapReport(data, "ALL");
    assert.equal(recap.kontrakAktifCount, 1);
    assert.equal(recap.kontrakTotalNilai, 30000000);
    assert.equal(recap.kontrakUangMasuk, 10000000);
    assert.equal(recap.kontrakSisaTagihan, 20000000);
    assert.equal(recap.gabunganUangMasuk, 10000000);
    assert.equal(recap.perArmada[0].jumlahKontrak, 1);
    assert.equal(recap.perArmada[0].uangMasuk, 10000000);

    // WhatsApp contract receipt contains key details
    const notaKontrak = buildKontrakWhatsAppText(
      data.kontrak[0],
      data.armada[0]
    );
    assert.ok(notaKontrak.includes("NOTA KONTRAK ARMADA"));
    assert.ok(notaKontrak.includes("PT Karya Proyek Madiun"));
    assert.ok(notaKontrak.includes("6 bulan"));

    // Finish contract -> armada returns to "Siap"
    const finished = updateKontrakStatus(
      data,
      kontrak.data.item.id,
      "Selesai"
    );
    assert.equal(finished.ok, true);
    if (!finished.ok) return;
    data = finished.data;
    assert.equal(
      getArmadaLiveStatuses(data, "2027-06-02")[0].statusTampil,
      "Siap"
    );

    // Delete contract works cleanly
    const delK = deleteKontrak(data, kontrak.data.item.id);
    assert.equal(delK.ok, true);
    if (delK.ok) assert.equal(delK.data.kontrak.length, 0);
  });

  it("formats WhatsApp receipts with hours, supports backup/restore (incl. legacy format), and exports CSV", () => {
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
      jamMulai: "07:30",
      tanggalSelesai: "2027-01-02",
      jamSelesai: "19:00",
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
    assert.ok(text.includes("07:30 WIB"));
    assert.ok(text.includes("19:00 WIB"));
    assert.ok(text.includes("Pak Hendra"));

    const waUrl = buildWhatsAppUrl("0857-1111-2222", text);
    assert.ok(waUrl.startsWith("https://wa.me/6285711112222?text="));

    // Backup round-trip
    const json = serializeBackupJson(data);
    const restored = parseBackupJson(json);
    assert.equal(restored.ok, true);
    if (restored.ok) {
      assert.equal(restored.data.armada.length, 1);
      assert.equal(restored.data.sewa[0].jamMulai, "07:30");
      assert.equal(restored.data.sewa[0].jamSelesai, "19:00");
    }

    // Legacy backup without `kontrak` or `jamMulai`/`jamSelesai` upgrades cleanly
    const legacyObj = JSON.parse(json);
    delete legacyObj.data.kontrak;
    delete legacyObj.data.sewa[0].jamMulai;
    delete legacyObj.data.sewa[0].jamSelesai;
    const restoredLegacy = parseBackupJson(JSON.stringify(legacyObj));
    assert.equal(restoredLegacy.ok, true);
    if (restoredLegacy.ok) {
      assert.equal(restoredLegacy.data.kontrak.length, 0);
      assert.equal(restoredLegacy.data.sewa[0].jamMulai, "08:00");
      assert.equal(restoredLegacy.data.sewa[0].jamSelesai, "08:00");
    }

    // Corrupt backup rejected
    assert.equal(parseBackupJson("{bad json").ok, false);
    assert.equal(validateRentalData({ armada: [], sewa: [null] }).ok, false);

    // CSV includes hours and UTF-8 BOM
    const csv = exportSewaToCsv(data);
    assert.ok(csv.startsWith("\uFEFF"));
    assert.ok(csv.includes("07:30"));
    assert.ok(csv.includes("19:00"));
  });

  it("internal auth only allows the single owner account and verifies signed session tokens", () => {
    const okUser = authenticateSimUser("owner", "OwnerFajar2026!");
    assert.ok(okUser);
    assert.equal(okUser.username, "owner");
    assert.equal(okUser.role, "Owner");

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
