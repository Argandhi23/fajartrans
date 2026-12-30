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

  // 1. Public pages must load 200 and NOT expose /sim link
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

  // 2. /sim without login must show Login page and NOT leak operational UI
  const unauthSim = await fetch(`http://127.0.0.1:${port}/sim`);
  assert.equal(unauthSim.status, 200);
  const unauthHtml = await unauthSim.text();
  assert.ok(
    unauthHtml.includes("Masuk ke panel operasional internal"),
    "/sim without login should show internal login screen"
  );
  assert.equal(
    unauthHtml.includes("Beranda Operasional"),
    false,
    "/sim without login leaked authenticated panel"
  );

  // 3. /api/sim without login must return 401
  const unauthGetApi = await fetch(`http://127.0.0.1:${port}/api/sim`);
  assert.equal(unauthGetApi.status, 401);
  const unauthPostApi = await fetch(`http://127.0.0.1:${port}/api/sim`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "validate-backup", backupJson: "{}" }),
  });
  assert.equal(unauthPostApi.status, 401);

  // 4. Auth login rejects wrong credentials and removed admin/staff accounts (401)
  for (const creds of [
    { username: "owner", password: "wrong" },
    { username: "admin", password: "FajarTrans2026!" },
    { username: "staff", password: "StaffMadiun2026!" },
  ]) {
    const badLogin = await fetch(`http://127.0.0.1:${port}/api/sim/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(creds),
    });
    assert.equal(badLogin.status, 401);
  }

  // 5. Auth login succeeds with single owner account & returns session cookie
  const goodLogin = await fetch(`http://127.0.0.1:${port}/api/sim/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "owner", password: "OwnerFajar2026!" }),
  });
  assert.equal(goodLogin.status, 200);
  const setCookie = goodLogin.headers.get("set-cookie");
  assert.ok(setCookie && setCookie.includes("fajartrans_sim_session="));
  const cookieHeader = setCookie.split(";")[0];

  // 6. Authenticated /sim renders clean all-zero operational panel
  const authSim = await fetch(`http://127.0.0.1:${port}/sim`, {
    headers: { Cookie: cookieHeader },
  });
  assert.equal(authSim.status, 200);
  const authHtml = await authSim.text();
  assert.ok(
    authHtml.includes("Beranda Operasional"),
    "Authenticated /sim missing Beranda Operasional"
  );
  assert.ok(
    authHtml.includes("Siap dipakai dari nol"),
    "Authenticated /sim should start in all-zero empty state"
  );
  assert.equal(
    authHtml.includes("52.330.000"),
    false,
    "Old academic simulation data leaked into /sim"
  );

  // 7. Authenticated GET /api/sim returns empty all-zero data
  const getApi = await fetch(`http://127.0.0.1:${port}/api/sim`, {
    headers: { Cookie: cookieHeader },
  });
  assert.equal(getApi.status, 200);
  const getJson = await getApi.json();
  assert.equal(getJson.ok, true);
  assert.equal(getJson.storageMode, "local");
  assert.equal(getJson.data.armada.length, 0);
  assert.equal(getJson.data.sewa.length, 0);
  assert.equal(getJson.data.kontrak.length, 0);

  // 8. Backup validation endpoint works for valid & invalid payloads
  const validBackup = JSON.stringify({
    app: "fajartrans-ops",
    version: 2,
    exportedAt: new Date().toISOString(),
    checksum: "00000000",
    data: {
      version: 2,
      updatedAt: new Date().toISOString(),
      armada: [],
      sewa: [],
      kontrak: [],
    },
  });
  const okBak = await fetch(`http://127.0.0.1:${port}/api/sim`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
    },
    body: JSON.stringify({ action: "validate-backup", backupJson: validBackup }),
  });
  assert.equal(okBak.status, 200);

  for (const [label, body, expectedStatus] of [
    [
      "corrupt backup",
      JSON.stringify({ action: "validate-backup", backupJson: "{corrupt" }),
      422,
    ],
    ["null body", "null", 400],
    ["unknown action in local mode", JSON.stringify({ action: "unknown" }), 400],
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

  // 9. Logout clears session
  const logout = await fetch(`http://127.0.0.1:${port}/api/sim/auth`, {
    method: "DELETE",
    headers: { Cookie: cookieHeader },
  });
  assert.equal(logout.status, 200);

  console.log("LIVE HTTP, AUTH & API SMOKE TESTS: ALL CHECKS PASSED!");
} finally {
  server.kill("SIGTERM");
}
