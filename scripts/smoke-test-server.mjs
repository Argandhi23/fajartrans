import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      // retry until ready
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("Server failed to start within timeout");
}

// Lightweight in-memory PostgREST simulator to verify every Supabase CRUD & RPC call end-to-end
function startMockSupabaseServer(port) {
  const db = {
    vehicles: new Map(),
    rentals: new Map(),
    contracts: new Map(),
    invoice_settings: new Map([
      [
        "default",
        {
          id: "default",
          company_name: "Fajar Trans Madiun",
          company_tagline: "Rental Mobil, Paket Wisata & Transportasi Korporat",
          company_address:
            "Jl. Cemp. Sari, Nongkobener, Tempursari, Kec. Wungu, Kabupaten Madiun, Jawa Timur 63181",
          company_phone: "0897-7312-135",
          company_email: "Fajartric@gmail.com",
          company_npwp: "",
          bank_name: "",
          bank_account_number: "",
          bank_account_holder: "",
          signer_name: "Fajar Trans Madiun",
          signer_title: "Owner / Pimpinan",
          invoice_notes: "Terima kasih.",
          payment_terms: "Transfer bank atau tunai.",
          updated_at: new Date().toISOString(),
        },
      ],
    ]),
    admin_audit_logs: [],
    rate_limits: new Map(),
    site_visitors: new Map(),
    revoked_sessions: new Set(),
  };

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", `http://127.0.0.1:${port}`);
    const apikey = req.headers["apikey"] || "";
    const auth = req.headers["authorization"] || "";
    if (apikey !== "sb_secret_mock_test_key" || auth !== "") {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ message: "Unauthorized" }));
      return;
    }

    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const bodyText = Buffer.concat(chunks).toString("utf8");
    const body = bodyText ? JSON.parse(bodyText) : null;

    const restPath = reqUrl.pathname.replace(/^\/rest\/v1\//, "");

    const sendJson = (status, data) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(data === undefined ? "" : JSON.stringify(data));
    };

    // RPCs
    if (restPath === "rpc/ops_check_login_rate_limit") {
      const key = body.p_key;
      const max = body.p_max_attempts ?? 5;
      const cur = db.rate_limits.get(key) || { attempts: 0, locked: false };
      if (cur.locked) {
        sendJson(200, [{ allowed: false, remaining_attempts: 0, retry_after_seconds: 900 }]);
        return;
      }
      if (!body.p_record_failure) {
        sendJson(200, [{ allowed: true, remaining_attempts: Math.max(0, max - cur.attempts), retry_after_seconds: 0 }]);
        return;
      }
      cur.attempts += 1;
      if (cur.attempts >= max) cur.locked = true;
      db.rate_limits.set(key, cur);
      sendJson(200, [
        {
          allowed: !cur.locked,
          remaining_attempts: Math.max(0, max - cur.attempts),
          retry_after_seconds: cur.locked ? 900 : 0,
        },
      ]);
      return;
    }

    if (restPath === "rpc/ops_clear_login_rate_limit") {
      db.rate_limits.delete(body.p_key);
      sendJson(204);
      return;
    }

    if (restPath === "rpc/ops_hit_visitor_buckets") {
      const keys = body.p_keys || [];
      if (body.p_increment) {
        for (const k of new Set(keys)) {
          db.site_visitors.set(k, (db.site_visitors.get(k) || 0) + 1);
        }
      }
      sendJson(
        200,
        keys.map((k) => ({ bucket_key: k, count: db.site_visitors.get(k) || 0 }))
      );
      return;
    }

    if (restPath === "rpc/ops_revoke_session_jti") {
      if (body?.p_jti) db.revoked_sessions.add(body.p_jti);
      sendJson(204);
      return;
    }

    if (restPath === "rpc/ops_is_session_revoked") {
      sendJson(200, Boolean(body?.p_jti && db.revoked_sessions.has(body.p_jti)));
      return;
    }

    // Table endpoints
    if (restPath === "admin_audit_logs" && req.method === "POST") {
      db.admin_audit_logs.push(...(Array.isArray(body) ? body : [body]));
      sendJson(201);
      return;
    }

    const tableMap = {
      vehicles: db.vehicles,
      rentals: db.rentals,
      contracts: db.contracts,
      invoice_settings: db.invoice_settings,
    }[restPath];

    if (!tableMap) {
      sendJson(404, { code: "PGRST205" });
      return;
    }

    const idFilter = reqUrl.searchParams.get("id");
    const kondisiFilter = reqUrl.searchParams.get("kondisi");
    const targetId = idFilter?.startsWith("eq.") ? idFilter.slice(3) : null;

    if (req.method === "GET") {
      let rows = Array.from(tableMap.values());
      if (targetId) rows = rows.filter((r) => r.id === targetId);
      if (kondisiFilter?.startsWith("eq.")) {
        rows = rows.filter((r) => r.kondisi === kondisiFilter.slice(3));
      }
      sendJson(200, rows);
      return;
    }

    if (req.method === "POST") {
      const prefer = String(req.headers["prefer"] || "");
      const merge = prefer.includes("resolution=merge-duplicates");
      const ignore = prefer.includes("resolution=ignore-duplicates");
      const rows = Array.isArray(body) ? body : [body];
      for (const row of rows) {
        if (tableMap.has(row.id)) {
          if (ignore) continue;
          if (!merge) {
            sendJson(409, { message: "Duplicate key" });
            return;
          }
        }
        tableMap.set(row.id, row);
      }
      sendJson(201);
      return;
    }

    if (req.method === "PATCH") {
      if (!targetId || !tableMap.has(targetId)) {
        sendJson(204);
        return;
      }
      tableMap.set(targetId, { ...tableMap.get(targetId), ...body });
      sendJson(204);
      return;
    }

    if (req.method === "DELETE") {
      if (targetId) tableMap.delete(targetId);
      sendJson(204);
      return;
    }

    sendJson(405);
  });

  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => resolve({ server, db }));
  });
}

const mockPort = 3197;
const appPort = 3199;
const { server: mockSupabase, db: mockDb } = await startMockSupabaseServer(mockPort);

const nextServer = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", String(appPort)],
  {
    stdio: "pipe",
    env: {
      ...process.env,
      ADMIN_OWNER_USERNAME: "owner",
      ADMIN_OWNER_PASSWORD: "OwnerFajar2026!",
      ADMIN_AUTH_SECRET:
        "smoke-test-only-random-secret-key-at-least-32-characters-long",
      SUPABASE_URL: `http://127.0.0.1:${mockPort}`,
      SUPABASE_SERVICE_ROLE_KEY: "sb_secret_mock_test_key",
    },
  }
);

try {
  await waitForServer(`http://127.0.0.1:${appPort}/`);

  // 1. Public pages load 200, carry security headers + CSP, and NEVER expose /admin or /sim
  for (const route of ["/", "/armada", "/kontak", "/tentang-kami"]) {
    const res = await fetch(`http://127.0.0.1:${appPort}${route}`);
    assert.equal(res.status, 200, `Route ${route} returned ${res.status}`);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    const csp = res.headers.get("content-security-policy") || "";
    assert.ok(csp.includes("default-src 'self'"));
    assert.equal(csp.includes("'unsafe-eval'"), false, "Prod CSP must not allow unsafe-eval");
    assert.equal(res.headers.get("x-powered-by"), null);

    const html = await res.text();
    assert.equal(
      html.includes('href="/sim"') || html.includes('href="/admin"'),
      false,
      `Public route ${route} exposes internal panel link`
    );
  }

  // 2. Legacy /sim and /api/sim return 404
  assert.equal((await fetch(`http://127.0.0.1:${appPort}/sim`)).status, 404);
  assert.equal((await fetch(`http://127.0.0.1:${appPort}/api/sim`)).status, 404);

  // 3. Unauthenticated /admin & /api/admin security checks
  const unauthHtml = await (await fetch(`http://127.0.0.1:${appPort}/admin`)).text();
  assert.ok(unauthHtml.includes("Admin Fajar Trans"));
  assert.equal(unauthHtml.includes("Beranda Operasional"), false);
  const apiUnauth = await fetch(`http://127.0.0.1:${appPort}/api/admin`);
  assert.equal(apiUnauth.status, 401);
  assert.ok((apiUnauth.headers.get("x-robots-tag") || "").includes("noindex"));

  // Oversized payload rejected with 413
  const oversized = await fetch(`http://127.0.0.1:${appPort}/api/admin/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "owner", password: "x".repeat(6000) }),
  });
  assert.equal(oversized.status, 413);

  // 4. CSRF, Content-Type, Visitor read-only GET, and Visitor POST dedup
  const csrf = await fetch(`http://127.0.0.1:${appPort}/api/admin/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
    body: JSON.stringify({ username: "owner", password: "OwnerFajar2026!" }),
  });
  assert.equal(csrf.status, 403);

  const badCt = await fetch(`http://127.0.0.1:${appPort}/api/admin/auth`, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ username: "owner", password: "OwnerFajar2026!" }),
  });
  assert.equal(badCt.status, 415);

  const vGet1 = await (await fetch(`http://127.0.0.1:${appPort}/api/visitors?hit=1`)).json();
  const vGet2 = await (await fetch(`http://127.0.0.1:${appPort}/api/visitors?hit=1`)).json();
  assert.equal(vGet1.total, 0);
  assert.equal(vGet2.total, 0);

  const vPost1 = await fetch(`http://127.0.0.1:${appPort}/api/visitors`, { method: "POST" });
  const vCookie = (vPost1.headers.get("set-cookie") || "").split(";")[0];
  const vJson1 = await vPost1.json();
  assert.equal(vJson1.total, 1);

  // Second immediate POST with dedup cookie does NOT inflate count
  const vJson2 = await (
    await fetch(`http://127.0.0.1:${appPort}/api/visitors`, {
      method: "POST",
      headers: { Cookie: vCookie },
    })
  ).json();
  assert.equal(vJson2.total, 1);

  // Even without cookie, same IP within 60s does NOT inflate count
  const vJson3 = await (
    await fetch(`http://127.0.0.1:${appPort}/api/visitors`, {
      method: "POST",
    })
  ).json();
  assert.equal(vJson3.total, 1);

  // 5. Rate-limit blocks on 5th failed login
  for (let i = 1; i <= 4; i += 1) {
    const r = await fetch(`http://127.0.0.1:${appPort}/api/admin/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.99" },
      body: JSON.stringify({ username: "owner", password: "wrong" }),
    });
    assert.equal(r.status, 401);
  }
  const locked = await fetch(`http://127.0.0.1:${appPort}/api/admin/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.99" },
    body: JSON.stringify({ username: "owner", password: "wrong" }),
  });
  assert.equal(locked.status, 429);

  // 6. Owner login succeeds
  const login = await fetch(`http://127.0.0.1:${appPort}/api/admin/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.10" },
    body: JSON.stringify({ username: "owner", password: "OwnerFajar2026!" }),
  });
  assert.equal(login.status, 200);
  const cookieHeader = (login.headers.get("set-cookie") || "").split(";")[0];
  assert.ok(cookieHeader.startsWith("fajartrans_admin_session="));

  const apiPost = async (payload) => {
    const res = await fetch(`http://127.0.0.1:${appPort}/api/admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    return { status: res.status, json };
  };

  // 7. Full Admin CRUD: Armada Create -> Update -> Toggle -> Public Sync check!
  const createArm = await apiPost({
    action: "save-armada",
    input: {
      nama: "Innova Reborn AT",
      platNomor: "AE 9988 FT",
      warna: "Hitam",
      kategori: "MPV",
      tipeDefault: "Lepas Kunci",
      tarifHarian: 850000,
    },
  });
  assert.equal(createArm.status, 200);
  assert.equal(createArm.json.data.armada.length, 1);
  assert.equal(createArm.json.data.armada[0].warna, "Hitam");
  const armId = createArm.json.data.armada[0].id;

  // Verify public /armada reflects new vehicle & color WITHOUT leaking plate number!
  const publicArmadaHtml = await (await fetch(`http://127.0.0.1:${appPort}/armada`)).text();
  assert.ok(
    publicArmadaHtml.includes("Innova Reborn AT"),
    "Public /armada should reflect synced vehicle from Supabase"
  );
  assert.ok(
    publicArmadaHtml.includes("Hitam"),
    "Public /armada should display vehicle color"
  );
  assert.equal(
    publicArmadaHtml.includes("AE 9988 FT"),
    false,
    "Public /armada must NEVER leak private plat_nomor"
  );

  // Update armada
  const updArm = await apiPost({
    action: "save-armada",
    input: {
      id: armId,
      nama: "Innova Reborn AT",
      platNomor: "AE 9988 FT",
      warna: "Putih",
      kategori: "MPV",
      tipeDefault: "Lepas Kunci",
      tarifHarian: 900000,
    },
  });
  assert.equal(updArm.status, 200);
  assert.equal(updArm.json.data.armada[0].tarifHarian, 900000);
  assert.equal(updArm.json.data.armada[0].warna, "Putih");

  // Toggle Servis -> Siap
  assert.equal((await apiPost({ action: "toggle-armada", armadaId: armId, kondisi: "Servis" })).status, 200);
  assert.equal((await apiPost({ action: "toggle-armada", armadaId: armId, kondisi: "Siap" })).status, 200);

  // 8. Full Admin CRUD: Sewa Create -> Status -> Payment -> Delete
  const createSewa = await apiPost({
    action: "save-sewa",
    input: {
      armadaId: armId,
      namaPenyewa: "Mas Siswanto",
      instansiPenyewa: "Dinas PU Madiun",
      alamatPenyewa: "Jl. Pahlawan 10",
      noWa: "081234567890",
      tanggalMulai: "2027-01-05",
      jamMulai: "08:00",
      tanggalSelesai: "2027-01-07",
      jamSelesai: "08:00",
      tipeSewa: "Lepas Kunci",
      biayaTambahan: 100000,
      keteranganTambahan: "Antar Stasiun",
      jumlahBayar: 500000,
      status: "Booking",
    },
  });
  assert.equal(createSewa.status, 200);
  const sewaId = createSewa.json.data.sewa[0].id;
  assert.equal(createSewa.json.data.sewa[0].totalBiaya, 1900000);

  assert.equal((await apiPost({ action: "update-sewa-status", sewaId, status: "Berjalan" })).status, 200);
  // Cannot mark vehicle Servis while Berjalan rental is active
  assert.equal((await apiPost({ action: "toggle-armada", armadaId: armId, kondisi: "Servis" })).status, 422);
  // Reject non-numeric/null payment payload
  assert.equal((await apiPost({ action: "record-payment", sewaId, jumlahBayar: null })).status, 400);
  // Reject editing non-existent/deleted record ID (409)
  assert.equal(
    (await apiPost({
      action: "save-sewa",
      input: {
        id: "SW-9999-999",
        armadaId: armId,
        namaPenyewa: "Hantu",
        tanggalMulai: "2027-01-10",
        tanggalSelesai: "2027-01-11",
        tipeSewa: "Lepas Kunci",
      },
    })).status,
    409
  );
  const paySewa = await apiPost({ action: "record-payment", sewaId, jumlahBayar: 1900000 });
  assert.equal(paySewa.status, 200);
  assert.equal(paySewa.json.data.sewa[0].jumlahBayar, 1900000);
  assert.equal((await apiPost({ action: "delete-sewa", sewaId })).status, 200);

  // 9. Full Admin CRUD: Kontrak Create -> Payment -> Status -> Delete
  const createKontrak = await apiPost({
    action: "save-kontrak",
    input: {
      armadaId: armId,
      namaPihak: "PT Madiun Sejahtera",
      alamatPihak: "Jl. Sudirman 1",
      picNama: "Pak Andi",
      tanggalMulai: "2027-02-01",
      tanggalSelesai: "2027-05-01",
      durasiBulan: 3,
      tarifBulanan: 5000000,
      jumlahBayar: 5000000,
      status: "Aktif",
    },
  });
  assert.equal(createKontrak.status, 200);
  const kontrakId = createKontrak.json.data.kontrak[0].id;
  assert.equal((await apiPost({ action: "record-kontrak-payment", kontrakId, jumlahBayar: 15000000 })).status, 200);
  assert.equal((await apiPost({ action: "update-kontrak-status", kontrakId, status: "Selesai" })).status, 200);
  assert.equal((await apiPost({ action: "delete-kontrak", kontrakId })).status, 200);

  // 10. Invoice Settings Update + Delete Armada + Import Catalog + Reset All
  const saveSettings = await apiPost({
    action: "save-invoice-settings",
    input: {
      companyName: "Fajar Trans Madiun",
      bankName: "Bank BCA",
      bankAccountNumber: "1770-9988-77",
      bankAccountHolder: "Fajar Trans Madiun",
      signerName: "Mas Fajar",
      signerTitle: "Owner",
    },
  });
  assert.equal(saveSettings.status, 200);
  assert.equal(saveSettings.json.data.invoiceSettings.bankName, "Bank BCA");

  assert.equal((await apiPost({ action: "delete-armada", armadaId: armId })).status, 200);
  const imp = await apiPost({ action: "import-catalog" });
  assert.equal(imp.status, 200);
  assert.equal(imp.json.addedCount, 12);

  // Destructive bulk-wipe actions are intentionally removed from live API
  assert.equal((await apiPost({ action: "reset-all" })).status, 400);
  assert.equal((await apiPost({ action: "restore-backup", backupJson: "{}" })).status, 400);
  assert.ok(mockDb.admin_audit_logs.length >= 10, "Audit logs should record all mutations");

  // 11. Logout immediately revokes cookie both in memory and in Supabase revocation table
  assert.equal(
    (await fetch(`http://127.0.0.1:${appPort}/api/admin/auth`, { method: "DELETE", headers: { Cookie: cookieHeader } })).status,
    200
  );
  assert.equal(mockDb.revoked_sessions.size, 1, "Logout must persist JTI revocation to Supabase");
  assert.equal(
    (await fetch(`http://127.0.0.1:${appPort}/api/admin`, { headers: { Cookie: cookieHeader } })).status,
    401
  );

  console.log("FULL E2E ADMIN CRUD, PUBLIC SYNC, VISITOR, CSRF, RATE-LIMIT & AUTH SMOKE TESTS: ALL PASSED!");
} finally {
  nextServer.kill("SIGTERM");
  mockSupabase.close();
}
