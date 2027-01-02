import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDaysToIsoDate,
  addMonthsToIsoDate,
  buildDashboardSummary,
  buildKontrakInvoiceModel,
  buildKontrakWhatsAppText,
  buildRecapReport,
  buildSewaInvoiceModel,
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
  saveInvoiceSettings,
  saveKontrak,
  saveSewa,
  serializeBackupJson,
  terbilangRupiah,
  toggleArmadaKondisi,
  updateKontrakStatus,
  updateSewaStatus,
  validateRentalData,
} from "../src/lib/admin/index";
import {
  normalizeVehicleColor,
  resolveVehiclePhoto,
} from "../src/lib/vehicle-photo";
import { groupPublicVehiclesToCatalog } from "../src/lib/public-catalog";
import { carList } from "../src/lib/data";
import {
  authenticateAdminUser,
  checkMemoryLoginRateLimit,
  clearMemoryLoginRateLimit,
  createSessionToken,
  getAuthConfigStatus,
  hashPasswordScrypt,
  verifySameOriginRequest,
  verifySessionToken,
} from "../src/lib/admin/auth";

describe("Fajar Trans Admin Operasional & Keamanan (/admin)", () => {
  it("starts with clean empty state and default invoice settings", () => {
    const empty = createEmptyRentalData("2027-01-01T00:00:00.000Z");
    assert.equal(empty.version, 3);
    assert.equal(empty.armada.length, 0);
    assert.equal(empty.sewa.length, 0);
    assert.equal(empty.kontrak.length, 0);
    assert.equal(empty.invoiceSettings.companyName, "Fajar Trans Madiun");

    const dash = buildDashboardSummary(empty, "2027-01-01");
    assert.equal(dash.sedangJalan, 0);
    assert.equal(dash.unitKontrak, 0);
    assert.equal(dash.armadaSiap, 0);
    assert.equal(dash.totalArmada, 0);
    assert.equal(dash.belumLunasNominal, 0);

    const recap = buildRecapReport(empty, "ALL");
    assert.equal(recap.totalSewa, 0);
    assert.equal(recap.gabunganUangMasuk, 0);
  });

  it("handles date, time, and Indonesian Terbilang conversion accurately", () => {
    assert.equal(isValidIsoDate("2027-01-02"), true);
    assert.equal(isValidIsoDate("2026-02-29"), false);
    assert.equal(isValidIsoDate("2024-02-29"), true);
    assert.equal(isValidTimeHm("20:30"), true);
    assert.equal(isValidTimeHm("24:00"), false);

    assert.equal(calculateDaysBetween("2027-01-01", "2027-01-03"), 2);
    assert.equal(addDaysToIsoDate("2027-01-01", 2), "2027-01-03");
    assert.equal(addMonthsToIsoDate("2027-01-31", 1), "2027-02-28");

    assert.equal(terbilangRupiah(0), "Nol Rupiah");
    assert.equal(
      terbilangRupiah(1_400_000),
      "Satu Juta Empat Ratus Ribu Rupiah"
    );
    assert.equal(
      terbilangRupiah(30_250_500),
      "Tiga Puluh Juta Dua Ratus Lima Puluh Ribu Lima Ratus Rupiah"
    );
  });

  it("manages armada CRUD, service toggle, delete guard, and idempotent catalog import", () => {
    let data = createEmptyRentalData();

    assert.equal(
      saveArmada(data, {
        nama: "A",
        kategori: "MPV",
        tipeDefault: "Lepas Kunci",
        tarifHarian: 0,
      }).ok,
      false
    );

    const added = saveArmada(data, {
      nama: "Innova Reborn AT",
      platNomor: "ae 1234 xx",
      warna: "hitam",
      kategori: "MPV",
      tipeDefault: "Lepas Kunci",
      tarifHarian: 600000,
    });
    assert.equal(added.ok, true);
    if (!added.ok) return;
    assert.equal(added.data.item.id, "ARM-01");
    assert.equal(added.data.item.platNomor, "AE 1234 XX");
    assert.equal(added.data.item.warna, "Hitam");
    data = added.data.data;

    const servis = toggleArmadaKondisi(data, "ARM-01", "Servis");
    assert.equal(servis.ok, true);
    if (servis.ok) data = servis.data;
    const siap = toggleArmadaKondisi(data, "ARM-01", "Siap");
    assert.equal(siap.ok, true);
    if (siap.ok) data = siap.data;

    const sampleCatalog = [
      { id: "innova", name: "Innova Reborn AT", price: 600000, duration: "Per Day" },
      { id: "brio", name: "Brio AT", price: 300000, duration: "24 Jam" },
      { id: "hiace", name: "Hiace Commuter", price: 1200000, duration: "Day + Driver" },
    ];
    const imported1 = importCatalogArmada(data, sampleCatalog);
    assert.equal(imported1.addedCount, 2);
    const imported2 = importCatalogArmada(imported1.data, sampleCatalog);
    assert.equal(imported2.addedCount, 0);

    const del = deleteArmada(imported1.data, "ARM-02");
    assert.equal(del.ok, true);

    // Control characters stripped cleanly
    const ctrlRes = saveArmada(data, {
      nama: "Avanza\u0000 Veloz\u0007",
      platNomor: "ae 12\u000034 xy",
      kategori: "MPV",
      tipeDefault: "Lepas Kunci",
      tarifHarian: 400000,
    });
    assert.equal(ctrlRes.ok, true);
    if (ctrlRes.ok) {
      assert.equal(ctrlRes.data.item.nama, "Avanza Veloz");
      assert.equal(ctrlRes.data.item.platNomor, "AE 1234 XY");
    }
  });

  it("builds official corporate invoices with kode nota, WIB date/time, Terbilang, and bank settings", () => {
    let data = createEmptyRentalData("2027-01-01T16:09:00.000Z");

    const settingsRes = saveInvoiceSettings(data, {
      companyName: "Fajar Trans Madiun",
      bankName: "Bank BCA",
      bankAccountNumber: "1770-8899-00",
      bankAccountHolder: "Fajar Trans Madiun",
      signerName: "Mas Fajar",
      signerTitle: "Owner",
    });
    assert.equal(settingsRes.ok, true);
    if (!settingsRes.ok) return;
    data = settingsRes.data.data;

    const armRes = saveArmada(data, {
      nama: "Innova Reborn AT",
      platNomor: "AE 1234 XX",
      kategori: "MPV",
      tipeDefault: "Lepas Kunci",
      tarifHarian: 600000,
    });
    assert.equal(armRes.ok, true);
    if (!armRes.ok) return;
    data = armRes.data.data;

    const sewaRes = saveSewa(
      data,
      {
        armadaId: "ARM-01",
        namaPenyewa: "Mas Siswanto",
        instansiPenyewa: "Dinas Pekerjaan Umum Madiun",
        alamatPenyewa: "Jl. Pahlawan No. 10, Madiun",
        noWa: "0812-9999-8888",
        tanggalMulai: "2027-01-01",
        jamMulai: "20:30",
        tanggalSelesai: "2027-01-03",
        jamSelesai: "20:30",
        tipeSewa: "Lepas Kunci",
        tarifHarian: 600000,
        biayaTambahan: 200000,
        keteranganTambahan: "Antar-Jemput Stasiun",
        jumlahBayar: 1400000,
        metodeBayar: "Transfer BCA",
        status: "Berjalan",
        tujuan: "Kunjungan Kerja Surabaya",
      },
      "2027-01-01T16:09:00.000Z" // 23:09 WIB
    );
    assert.equal(sewaRes.ok, true);
    if (!sewaRes.ok) return;
    data = sewaRes.data.data;

    const invoice = buildSewaInvoiceModel(
      sewaRes.data.item,
      data.armada[0],
      data.invoiceSettings
    );
    assert.equal(invoice.kodeNota, "SW-2701-001");
    assert.equal(invoice.nomorInvoice, "INV/SW-2701-001");
    assert.equal(invoice.tanggalTerbit, "1 Jan 2027");
    assert.equal(invoice.jamTerbit, "23:09 WIB");
    assert.equal(invoice.totalTagihan, 1400000);
    assert.equal(invoice.statusBayar, "Lunas");
    assert.equal(invoice.terbilang, "Satu Juta Empat Ratus Ribu Rupiah");
    assert.equal(invoice.items.length, 2);
    assert.equal(invoice.settings.bankName, "Bank BCA");
    assert.ok(invoice.filename.endsWith(".pdf"));

    const waText = buildWhatsAppReceiptText(sewaRes.data.item, data.armada[0]);
    assert.ok(waText.includes("SW-2701-001"));
    assert.ok(waText.includes("23:09 WIB"));
    assert.ok(waText.includes("20:30 WIB"));
    assert.ok(waText.includes("Dinas Pekerjaan Umum Madiun"));
    assert.ok(waText.includes("LUNAS"));
  });

  it("enforces time-aware schedule conflicts, contracts, payment flows, and CSV formula protection", () => {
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

    // Same-day morning & non-overlapping afternoon trips allowed
    const morning = saveSewa(data, {
      armadaId: "ARM-01",
      namaPenyewa: "=CMD('calc')", // CSV formula injection payload test
      tanggalMulai: "2027-01-05",
      jamMulai: "07:00",
      tanggalSelesai: "2027-01-05",
      jamSelesai: "12:00",
      tipeSewa: "Lepas Kunci",
      jumlahBayar: 100000,
      status: "Booking",
    });
    assert.equal(morning.ok, true);
    if (!morning.ok) return;
    data = morning.data.data;

    // Overlapping hour rejected
    assert.equal(
      saveSewa(data, {
        armadaId: "ARM-01",
        namaPenyewa: "Ibu Rina",
        tanggalMulai: "2027-01-05",
        jamMulai: "11:00",
        tanggalSelesai: "2027-01-05",
        jamSelesai: "16:00",
        tipeSewa: "Lepas Kunci",
      }).ok,
      false
    );

    const csv = exportSewaToCsv(data);
    assert.ok(csv.startsWith("\uFEFF"));
    assert.ok(csv.includes("'=CMD('calc')"), "CSV should neutralize leading '='");

    const payDone = recordSewaPayment(data, morning.data.item.id, 350000);
    assert.equal(payDone.ok, true);
    if (!payDone.ok) return;
    data = payDone.data;
    assert.equal(getPaymentBreakdown(data.sewa[0]).status, "Lunas");

    const doneSewa = updateSewaStatus(data, morning.data.item.id, "Selesai");
    assert.equal(doneSewa.ok, true);
    if (!doneSewa.ok) return;
    data = doneSewa.data;

    // Server-side guard: active Berjalan sewa prevents marking unit Servis
    const runningSewa = saveSewa(data, {
      armadaId: "ARM-01",
      namaPenyewa: "Budi Santoso",
      tanggalMulai: "2027-01-10",
      jamMulai: "08:00",
      tanggalSelesai: "2027-01-11",
      jamSelesai: "08:00",
      tipeSewa: "Lepas Kunci",
      status: "Berjalan",
    });
    assert.equal(runningSewa.ok, true);
    if (!runningSewa.ok) return;
    assert.equal(
      toggleArmadaKondisi(runningSewa.data.data, "ARM-01", "Servis").ok,
      false
    );

    // Contract lifecycle & invoice
    const kRes = saveKontrak(data, {
      armadaId: "ARM-01",
      namaPihak: "PT Karya Proyek",
      alamatPihak: "Jl. Raya Caruban No. 1",
      picNama: "Pak Darmawan",
      noWa: "0813-2222-3333",
      tanggalMulai: "2027-02-01",
      tanggalSelesai: "2027-08-01",
      durasiBulan: 6,
      tarifBulanan: 5000000,
      jumlahBayar: 5000000,
      status: "Aktif",
    });
    assert.equal(kRes.ok, true);
    if (!kRes.ok) return;
    data = kRes.data.data;

    // Server-side guard: active contract prevents marking unit Servis
    assert.equal(toggleArmadaKondisi(data, "ARM-01", "Servis").ok, false);

    assert.equal(getArmadaLiveStatuses(data, "2027-02-10")[0].statusTampil, "Kontrak");
    const kInvoice = buildKontrakInvoiceModel(
      kRes.data.item,
      data.armada[0],
      data.invoiceSettings
    );
    assert.equal(kInvoice.totalTagihan, 30000000);
    assert.equal(kInvoice.sisaTagihan, 25000000);
    assert.ok(
      buildKontrakWhatsAppText(kRes.data.item, data.armada[0]).includes(
        "PT Karya Proyek"
      )
    );

    const kPaid = recordKontrakPayment(data, kRes.data.item.id, 30000000);
    assert.equal(kPaid.ok, true);
    if (kPaid.ok) data = kPaid.data;

    const kDone = updateKontrakStatus(data, kRes.data.item.id, "Selesai");
    assert.equal(kDone.ok, true);
    if (kDone.ok) data = kDone.data;

    assert.equal(getKnownCustomers(data.sewa).length, 1);
    assert.equal(normalizeWhatsAppNumber("0813-2222-3333"), "6281322223333");
    assert.ok(buildWhatsAppUrl("081322223333", "Halo").startsWith("https://wa.me/6281322223333?text="));

    // Backup v3 round-trip & legacy v2 compatibility
    const v3Json = serializeBackupJson(data);
    const restored = parseBackupJson(v3Json);
    assert.equal(restored.ok, true);
    if (restored.ok) {
      assert.equal(restored.data.armada.length, 1);
      assert.equal(restored.data.kontrak.length, 1);
    }

    // Legacy backup without checksum verification still upgrades cleanly
    const legacyObj = JSON.parse(v3Json);
    delete legacyObj.checksum;
    delete legacyObj.data.invoiceSettings;
    delete legacyObj.data.sewa[0].instansiPenyewa;
    const restoredLegacy = parseBackupJson(JSON.stringify(legacyObj));
    assert.equal(restoredLegacy.ok, true);

    // Tampered checksum rejected
    const tamperedObj = JSON.parse(v3Json);
    tamperedObj.checksum = "DEADBEEF";
    assert.equal(parseBackupJson(JSON.stringify(tamperedObj)).ok, false);

    assert.equal(parseBackupJson("{bad").ok, false);
    assert.equal(validateRentalData({ armada: [], sewa: [null] }).ok, false);

    assert.equal(deleteSewa(data, morning.data.item.id).ok, true);
    assert.equal(deleteKontrak(data, kRes.data.item.id).ok, true);
  });

  it("enforces hardened auth: owner-only login, scrypt hash support, fail-closed strict prod, CSRF, and rate-limit", () => {
    // Standard local login
    const okUser = authenticateAdminUser("owner", "OwnerFajar2026!");
    assert.ok(okUser);
    assert.equal(okUser.username, "owner");
    assert.equal(authenticateAdminUser("admin", "OwnerFajar2026!"), null);
    assert.equal(authenticateAdminUser("owner", "wrong"), null);

    // Session token round-trip & tamper rejection
    const now = Date.now();
    const token = createSessionToken(okUser, now);
    const verified = verifySessionToken(token, now + 1000);
    assert.ok(verified);
    assert.equal(verified.sub, "owner");
    assert.equal(verifySessionToken(`${token}x`, now + 1000), null);
    assert.equal(verifySessionToken(token, now + 13 * 60 * 60 * 1000), null);

    // Scrypt password hash support
    const prevHash = process.env.ADMIN_OWNER_PASSWORD_HASH;
    try {
      process.env.ADMIN_OWNER_PASSWORD_HASH = hashPasswordScrypt("SuperSecret99!");
      assert.ok(authenticateAdminUser("owner", "SuperSecret99!"));
      assert.equal(authenticateAdminUser("owner", "OwnerFajar2026!"), null);
    } finally {
      if (prevHash === undefined) delete process.env.ADMIN_OWNER_PASSWORD_HASH;
      else process.env.ADMIN_OWNER_PASSWORD_HASH = prevHash;
    }

    // Strict production mode fails closed when env vars missing
    const prevStrict = process.env.REQUIRE_STRICT_AUTH;
    const prevPass = process.env.ADMIN_OWNER_PASSWORD;
    const prevSec = process.env.ADMIN_AUTH_SECRET;
    try {
      process.env.REQUIRE_STRICT_AUTH = "true";
      delete process.env.ADMIN_OWNER_PASSWORD;
      delete process.env.ADMIN_AUTH_SECRET;
      assert.equal(getAuthConfigStatus().ready, false);
      assert.equal(authenticateAdminUser("owner", "OwnerFajar2026!"), null);
      assert.equal(verifySessionToken(token, now + 1000), null);
    } finally {
      if (prevStrict === undefined) delete process.env.REQUIRE_STRICT_AUTH;
      else process.env.REQUIRE_STRICT_AUTH = prevStrict;
      if (prevPass === undefined) delete process.env.ADMIN_OWNER_PASSWORD;
      else process.env.ADMIN_OWNER_PASSWORD = prevPass;
      if (prevSec === undefined) delete process.env.ADMIN_AUTH_SECRET;
      else process.env.ADMIN_AUTH_SECRET = prevSec;
    }

    // Same-origin CSRF verification
    assert.equal(
      verifySameOriginRequest(
        new Headers({ host: "fajartrans.vercel.app", origin: "https://fajartrans.vercel.app" })
      ),
      true
    );
    assert.equal(
      verifySameOriginRequest(
        new Headers({ host: "fajartrans.vercel.app", origin: "https://evil.example" })
      ),
      false
    );

    // Rate-limit locks out on 5th consecutive failure
    const rlKey = `test-rl-${Date.now()}`;
    clearMemoryLoginRateLimit(rlKey);
    for (let i = 1; i <= 4; i += 1) {
      const v = checkMemoryLoginRateLimit(rlKey, true, now);
      assert.equal(v.allowed, true);
    }
    const fifth = checkMemoryLoginRateLimit(rlKey, true, now);
    assert.equal(fifth.allowed, false);
    assert.ok(fifth.retryAfterSeconds > 0);
    clearMemoryLoginRateLimit(rlKey);
  });

  it("resolves color-matched vehicle photos and groups public catalog cleanly without exposing plates", () => {
    assert.equal(normalizeVehicleColor("putih"), "Putih");
    assert.equal(normalizeVehicleColor("WRNA MERAH"), "Merah");
    assert.equal(normalizeVehicleColor("", "New Brio Lemon AT"), "Lemon");

    // Verify all 12 official model+color photo mappings
    assert.equal(resolveVehiclePhoto("New Brio MT", "Putih"), "/images/cars/new-brio-putih.webp");
    assert.equal(resolveVehiclePhoto("New Brio MT", "Merah"), "/images/cars/new-brio-merah.webp");
    assert.equal(resolveVehiclePhoto("New Brio AT", "Lemon"), "/images/cars/new-brio-lemon.webp");
    assert.equal(resolveVehiclePhoto("Brio AT", "Kuning"), "/images/cars/brio-kuning.webp");
    assert.equal(resolveVehiclePhoto("All New Avanza AT", "Hitam"), "/images/cars/all-new-avanza-hitam.webp");
    assert.equal(resolveVehiclePhoto("All New Xenia MT", "Putih"), "/images/cars/all-new-xenia-putih.webp");
    assert.equal(resolveVehiclePhoto("Avanza Veloz FC MT", "Putih"), "/images/cars/avanza-veloz-fc-putih.webp");
    assert.equal(resolveVehiclePhoto("Xenia FC MT", "Putih"), "/images/cars/xenia-fc-putih.webp");
    assert.equal(resolveVehiclePhoto("Innova Reborn AT", "Hitam"), "/images/cars/innova-reborn-hitam.webp");
    assert.equal(resolveVehiclePhoto("Innova Reborn AT", "Putih"), "/images/cars/innova-reborn-putih.webp");
    assert.equal(resolveVehiclePhoto("Hiace Premio", "Putih"), "/images/cars/hiace-premio-putih.webp");
    assert.equal(resolveVehiclePhoto("Hiace Commuter", "Silver"), "/images/cars/hiace-commuter-silver.webp");

    // Verify fallback catalog has 10 models & 15 total units
    assert.equal(carList.length, 10);
    assert.equal(
      carList.reduce((sum, c) => sum + (c.unitCount ?? 1), 0),
      15
    );

    // Verify public grouping collapses duplicate models into color variants & excludes Servis
    const grouped = groupPublicVehiclesToCatalog([
      { id: "ARM-01", nama: "New Brio MT", warna: "Putih", kategori: "City Car", tipe_default: "Lepas Kunci", tarif_harian: 300000, kondisi: "Siap" },
      { id: "ARM-02", nama: "New Brio MT", warna: "Merah", kategori: "City Car", tipe_default: "Lepas Kunci", tarif_harian: 300000, kondisi: "Siap" },
      { id: "ARM-11", nama: "Innova Reborn AT", warna: "Hitam", kategori: "MPV", tipe_default: "Lepas Kunci", tarif_harian: 600000, kondisi: "Siap" },
      { id: "ARM-12", nama: "Innova Reborn AT", warna: "Hitam", kategori: "MPV", tipe_default: "Lepas Kunci", tarif_harian: 600000, kondisi: "Siap" },
      { id: "ARM-13", nama: "Innova Reborn AT", warna: "Putih", kategori: "MPV", tipe_default: "Lepas Kunci", tarif_harian: 600000, kondisi: "Siap" },
      { id: "ARM-99", nama: "Unit Servis", warna: "Putih", kategori: "MPV", tipe_default: "Lepas Kunci", tarif_harian: 350000, kondisi: "Servis" },
    ]);
    assert.equal(grouped.length, 2);
    assert.equal(grouped[0].name, "New Brio MT");
    assert.equal(grouped[0].unitCount, 2);
    assert.equal(grouped[0].colors?.length, 2);
    assert.equal(grouped[0].colors?.[0].imageUrl, "/images/cars/new-brio-putih.webp");
    assert.equal(grouped[0].colors?.[1].imageUrl, "/images/cars/new-brio-merah.webp");
    assert.equal(grouped[1].name, "Innova Reborn AT");
    assert.equal(grouped[1].unitCount, 3);
    assert.equal(grouped[1].colors?.[0].name, "Hitam");
    assert.equal(grouped[1].colors?.[0].unitCount, 2);
    assert.equal(grouped[1].colors?.[1].name, "Putih");
    assert.equal(grouped[1].colors?.[1].unitCount, 1);
  });
});
