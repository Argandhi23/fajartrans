import assert from "node:assert/strict";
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

const port = 3199;
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", String(port)],
  { stdio: "pipe" }
);

try {
  await waitForServer(`http://127.0.0.1:${port}/`);

  // 1. Public pages must NOT expose /sim link
  for (const route of ["/", "/armada", "/kontak", "/tentang-kami"]) {
    const res = await fetch(`http://127.0.0.1:${port}${route}`);
    assert.equal(res.status, 200, `Route ${route} returned ${res.status}`);
    const html = await res.text();
    assert.equal(
      html.includes('href="/sim"'),
      false,
      `Public route ${route} still exposes /sim link`
    );
  }

  // 2. /sim without login must show Login page and NOT leak internal revenue
  const unauthSim = await fetch(`http://127.0.0.1:${port}/sim`);
  assert.equal(unauthSim.status, 200);
  const unauthHtml = await unauthSim.text();
  assert.ok(
    unauthHtml.includes("Akses internal operasional"),
    "/sim without login should show internal login screen"
  );
  assert.equal(
    unauthHtml.includes("52.330.000"),
    false,
    "/sim without login leaked internal revenue data"
  );

  // 3. /api/sim without login must return 401
  const unauthGetApi = await fetch(`http://127.0.0.1:${port}/api/sim`);
  assert.equal(unauthGetApi.status, 401);
  const unauthPostApi = await fetch(`http://127.0.0.1:${port}/api/sim`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "run-tests" }),
  });
  assert.equal(unauthPostApi.status, 401);

  // 4. Auth login rejects wrong credentials (401)
  const badLogin = await fetch(`http://127.0.0.1:${port}/api/sim/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "admin", password: "wrong" }),
  });
  assert.equal(badLogin.status, 401);

  // 5. Auth login succeeds with valid credentials & returns session cookie
  const goodLogin = await fetch(`http://127.0.0.1:${port}/api/sim/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "admin", password: "FajarTrans2026!" }),
  });
  assert.equal(goodLogin.status, 200);
  const setCookie = goodLogin.headers.get("set-cookie");
  assert.ok(setCookie && setCookie.includes("fajartrans_sim_session="));
  const cookieHeader = setCookie.split(";")[0];

  // 6. Authenticated /sim renders dashboard
  const authSim = await fetch(`http://127.0.0.1:${port}/sim`, {
    headers: { Cookie: cookieHeader },
  });
  assert.equal(authSim.status, 200);
  const authHtml = await authSim.text();
  assert.ok(authHtml.includes("52.330.000"), "Authenticated /sim missing KPI");

  // 7. Authenticated GET /api/sim
  const getApi = await fetch(`http://127.0.0.1:${port}/api/sim`, {
    headers: { Cookie: cookieHeader },
  });
  assert.equal(getApi.status, 200);
  const getJson = await getApi.json();
  assert.equal(getJson.status, "healthy");
  assert.equal(getJson.database.transaksi.length, 24);
  assert.equal(getJson.scenarios.length, 5);
  assert.equal(
    getJson.scenarios.every((s) => s.passed),
    true
  );

  // 8. Authenticated POST /api/sim run-tests
  const postTests = await fetch(`http://127.0.0.1:${port}/api/sim`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
    },
    body: JSON.stringify({ action: "run-tests" }),
  });
  assert.equal(postTests.status, 200);
  const postTestsJson = await postTests.json();
  assert.equal(postTestsJson.ok, true);

  // 9. Round-trip export-backup -> validate-backup
  const exportRes = await fetch(`http://127.0.0.1:${port}/api/sim`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
    },
    body: JSON.stringify({ action: "export-backup" }),
  });
  assert.equal(exportRes.status, 200);
  const exportJson = await exportRes.json();
  assert.equal(exportJson.ok, true);

  const postBackupOk = await fetch(`http://127.0.0.1:${port}/api/sim`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
    },
    body: JSON.stringify({
      action: "validate-backup",
      backupJson: exportJson.backupJson,
    }),
  });
  assert.equal(postBackupOk.status, 200);
  const bakOkJson = await postBackupOk.json();
  assert.equal(bakOkJson.ok, true);
  assert.equal(bakOkJson.data.summary.checksumValid, true);

  // 10. Negative API tests (must not 500)
  for (const [label, body, expectedStatus] of [
    ["corrupt backup", JSON.stringify({ action: "validate-backup", backupJson: "{corrupt" }), 422],
    ["null body", "null", 400],
    ["malformed db", JSON.stringify({ action: "run-tests", database: { broken: true } }), 422],
    [
      "null row",
      JSON.stringify({
        action: "run-tests",
        database: {
          metadata: {},
          armada: [null],
          pelanggan: [],
          layanan: [],
          transaksi: [null],
          lokasi_gis: [],
        },
      }),
      422,
    ],
    ["unknown action", JSON.stringify({ action: "unknown" }), 400],
  ]) {
    const r = await fetch(`http://127.0.0.1:${port}/api/sim`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader,
      },
      body,
    });
    assert.equal(
      r.status,
      expectedStatus,
      `${label} returned ${r.status}, expected ${expectedStatus}`
    );
  }

  // 11. Logout clears session
  const logout = await fetch(`http://127.0.0.1:${port}/api/sim/auth`, {
    method: "DELETE",
    headers: { Cookie: cookieHeader },
  });
  assert.equal(logout.status, 200);

  console.log("LIVE HTTP, AUTH & API SMOKE TESTS: ALL CHECKS PASSED!");
} finally {
  server.kill("SIGTERM");
}
