#!/usr/bin/env node
/**
 * verify-vitrip — Executable verification harness for ViTrip (Next.js 15 + Playwright).
 * Subcommands:
 *   launch  [--port 3100] [--state-file <path>]
 *   doctor  --state-file <path>
 *   drive   --state-file <path> --feature <name> --out-dir <path> [--viewport mobile|desktop|both]
 *   cleanup --state-file <path>
 */
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const ROOT = process.cwd();
const DEFAULT_PORT = 3100;
const HEALTH_TIMEOUT_MS = 25_000;

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const flags = {};
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = rest[i + 1];
      if (!next || next.startsWith("--")) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i += 1;
      }
    }
  }
  return { command, flags };
}

function isPortListening(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    const done = (listening) => {
      socket.destroy();
      resolve(listening);
    };
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
    socket.setTimeout(1000, () => done(false));
  });
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function readState(stateFile) {
  if (!stateFile) {
    throw new Error("Missing required --state-file <path>");
  }
  if (!fs.existsSync(stateFile)) {
    throw new Error(`State file not found: ${stateFile}`);
  }
  return JSON.parse(fs.readFileSync(stateFile, "utf8"));
}

async function waitForHealth(baseUrl, pid, timeoutMs = HEALTH_TIMEOUT_MS) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!isPidAlive(pid)) {
      throw new Error(`Server process (pid=${pid}) exited before becoming ready.`);
    }
    try {
      const res = await fetch(`${baseUrl}/api/health`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json?.status === "ok" && json?.app === "vitrip") {
          return json;
        }
      }
    } catch {
      // Retry until ready
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for ${baseUrl}/api/health after ${timeoutMs}ms.`);
}

async function cmdLaunch(flags) {
  const port = Number(flags.port ?? DEFAULT_PORT);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error(`Invalid port: ${flags.port}`);
  }

  const nextDir = path.join(ROOT, ".next");
  const buildIdPath = path.join(nextDir, "BUILD_ID");
  if (!fs.existsSync(buildIdPath)) {
    throw new Error(
      "Production build not found (.next/BUILD_ID missing). Run next build first."
    );
  }

  if (await isPortListening(port)) {
    throw new Error(
      `Port ${port} is already in use. Pick a free port with --port <port> so we never drive a foreign instance.`
    );
  }

  const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const stateFile =
    flags["state-file"] ??
    path.join(os.tmpdir(), `vitrip-verify-${runId}.json`);
  const logFile = path.join(os.tmpdir(), `vitrip-verify-${runId}.log`);

  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  const outFd = fs.openSync(logFile, "a");

  const child = spawn(
    process.execPath,
    [nextBin, "start", "-H", "127.0.0.1", "-p", String(port)],
    {
      cwd: ROOT,
      detached: true,
      stdio: ["ignore", outFd, outFd],
      env: {
        ...process.env,
        NEXT_PUBLIC_SUPABASE_URL:
          process.env.NEXT_PUBLIC_SUPABASE_URL || "https://example.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY:
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "verify-demo-anon-key",
        MOCK_AI: "true",
        CRON_SECRET: process.env.CRON_SECRET || "verify-local-cron-secret",
      },
    }
  );
  child.unref();
  fs.closeSync(outFd);

  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    const health = await waitForHealth(baseUrl, child.pid);
    const buildId = fs.readFileSync(buildIdPath, "utf8").trim();
    const state = {
      pid: child.pid,
      port,
      baseUrl,
      buildId,
      mockAi: Boolean(health.mockAi),
      logFile,
      startedAt: new Date().toISOString(),
    };
    fs.mkdirSync(path.dirname(path.resolve(stateFile)), { recursive: true });
    fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
    console.log(JSON.stringify({ ok: true, stateFile, ...state }, null, 2));
  } catch (err) {
    killPidTree(child.pid);
    const tail = fs.existsSync(logFile)
      ? fs.readFileSync(logFile, "utf8").slice(-1200)
      : "";
    throw new Error(`${err.message}\nServer log tail:\n${tail}`);
  }
}

async function cmdDoctor(flags) {
  const state = readState(flags["state-file"]);
  const checks = [];

  const alive = isPidAlive(state.pid);
  checks.push({ check: "pid_alive", pass: alive, pid: state.pid });

  const listening = await isPortListening(state.port);
  checks.push({ check: "port_listening", pass: listening, port: state.port });

  let health = null;
  try {
    const res = await fetch(`${state.baseUrl}/api/health`, { cache: "no-store" });
    health = res.ok ? await res.json() : null;
  } catch {
    health = null;
  }
  checks.push({
    check: "health_endpoint",
    pass: Boolean(
      health?.status === "ok" && health?.app === "vitrip" && health?.mockAi === true
    ),
    detail: health,
  });

  let cronStatus = 0;
  try {
    const res = await fetch(`${state.baseUrl}/api/cron/daily-pulse`, {
      cache: "no-store",
    });
    cronStatus = res.status;
  } catch {
    cronStatus = 0;
  }
  checks.push({
    check: "cron_auth_guard",
    pass: cronStatus === 401,
    status: cronStatus,
  });

  let demoStatus = 0;
  try {
    const res = await fetch(`${state.baseUrl}/demo`, { cache: "no-store" });
    demoStatus = res.status;
  } catch {
    demoStatus = 0;
  }
  checks.push({ check: "demo_route_200", pass: demoStatus === 200, status: demoStatus });

  const allPassed = checks.every((c) => c.pass);
  console.log(
    JSON.stringify(
      {
        ok: allPassed,
        baseUrl: state.baseUrl,
        pid: state.pid,
        buildId: state.buildId,
        checks,
      },
      null,
      2
    )
  );
  if (!allPassed) process.exit(1);
}

function killPidTree(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
      stdio: "ignore",
    });
  } else {
    try {
      process.kill(-pid, "SIGTERM");
    } catch {
      try {
        process.kill(pid, "SIGTERM");
      } catch {
        // Already exited
      }
    }
  }
}

async function cmdCleanup(flags) {
  const stateFile = flags["state-file"];
  const state = readState(stateFile);
  killPidTree(state.pid);

  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline && (await isPortListening(state.port))) {
    await new Promise((r) => setTimeout(r, 250));
  }
  const portFree = !(await isPortListening(state.port));

  if (state.logFile && fs.existsSync(state.logFile)) {
    try {
      fs.unlinkSync(state.logFile);
    } catch {
      // Best-effort log cleanup
    }
  }
  try {
    fs.unlinkSync(stateFile);
  } catch {
    // Best-effort state cleanup
  }

  console.log(
    JSON.stringify(
      { ok: portFree, killedPid: state.pid, port: state.port, portFree },
      null,
      2
    )
  );
  if (!portFree) process.exit(1);
}

async function launchBrowser() {
  const require = createRequire(path.join(ROOT, "package.json"));
  const { chromium } = require("playwright-core");
  const channels =
    process.platform === "win32"
      ? ["msedge", "chrome", undefined]
      : ["chrome", undefined];
  let lastErr;
  for (const channel of channels) {
    try {
      return await chromium.launch({
        headless: true,
        ...(channel ? { channel } : {}),
      });
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

async function captureEvidence(page, outDir, prefix) {
  fs.mkdirSync(outDir, { recursive: true });
  const pngPath = path.join(outDir, `${prefix}.png`);
  const ariaPath = path.join(outDir, `${prefix}.aria.txt`);

  await page.screenshot({ path: pngPath, fullPage: true });
  let ariaText = "";
  try {
    ariaText = await page.locator("body").ariaSnapshot();
  } catch {
    ariaText = await page.locator("body").innerText();
  }
  fs.writeFileSync(ariaPath, ariaText, "utf8");
  return { pngPath, ariaPath };
}

async function assertNoOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert.ok(
    metrics.scrollWidth <= metrics.innerWidth + 1,
    `Horizontal overflow detected (${label}): scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
  );
}

async function setThemeAndReload(page, theme) {
  await page.evaluate((nextTheme) => {
    window.localStorage.setItem("vitrip:theme", nextTheme);
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
    document.documentElement.style.colorScheme = nextTheme;
  }, theme);
  await page.reload({ waitUntil: "networkidle" });
  const hasDark = await page.evaluate(() =>
    document.documentElement.classList.contains("dark")
  );
  assert.equal(
    hasDark,
    theme === "dark",
    `Expected dark=${theme === "dark"} after reload`
  );
}

async function driveLandingSeoLegal(page, baseUrl, outDir, vpName) {
  // 1. Landing / (Light mode)
  const landingRes = await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
  assert.equal(landingRes?.status(), 200, "Expected 200 on landing /");
  await page.getByTestId("landing-provider-pill").waitFor({ state: "visible" });
  await page.getByTestId("landing-cta-primary").waitFor({ state: "visible" });
  await page.getByTestId("landing-cta-demo").waitFor({ state: "visible" });
  await page.getByTestId("landing-price-zero").waitFor({ state: "visible" });

  // Verify H1 contains provider text and Pino SVG mascot is rendered
  const h1Text = await page.locator("h1").first().innerText();
  assert.match(h1Text, /Monte seu roteiro/i);
  assert.match(h1Text, /Gemini|OpenAI|Claude|Groq|OpenRouter/i);

  const privacyLink = page.locator('footer a[href="/privacidade"]');
  const termsLink = page.locator('footer a[href="/termos"]');
  await privacyLink.waitFor({ state: "visible" });
  await termsLink.waitFor({ state: "visible" });

  await assertNoOverflow(page, `${vpName}-landing-light`);
  const evidenceLight = await captureEvidence(
    page,
    outDir,
    `${vpName}-landing-seo-legal-light`
  );

  // 2. Landing / (Dark mode via persisted preference + reload)
  await setThemeAndReload(page, "dark");
  await page.getByTestId("landing-provider-pill").waitFor({ state: "visible" });
  await assertNoOverflow(page, `${vpName}-landing-dark`);
  const evidenceDark = await captureEvidence(
    page,
    outDir,
    `${vpName}-landing-seo-legal-dark`
  );

  // Restore Light mode for legal & login checks
  await setThemeAndReload(page, "light");

  // 3. /privacidade
  const privRes = await page.goto(`${baseUrl}/privacidade`, {
    waitUntil: "networkidle",
  });
  assert.equal(privRes?.status(), 200, "Expected 200 on /privacidade");
  assert.match(await page.locator("h1").first().innerText(), /Política de Privacidade/i);
  assert.match(await page.locator("main").innerText(), /AES-256-GCM/);
  await assertNoOverflow(page, `${vpName}-privacidade`);

  // 4. /termos
  const termsRes = await page.goto(`${baseUrl}/termos`, {
    waitUntil: "networkidle",
  });
  assert.equal(termsRes?.status(), 200, "Expected 200 on /termos");
  assert.match(await page.locator("h1").first().innerText(), /Termos de Uso/i);
  await assertNoOverflow(page, `${vpName}-termos`);

  // 5. /login with 1-line discreet legal notice
  const loginRes = await page.goto(`${baseUrl}/login`, {
    waitUntil: "networkidle",
  });
  assert.equal(loginRes?.status(), 200, "Expected 200 on /login");
  const loginBody = await page.locator("main").innerText();
  assert.match(loginBody, /Ao continuar, você concorda com os Termos de Uso e a Política de Privacidade/i);
  await assertNoOverflow(page, `${vpName}-login`);

  // 6. SEO, OG & PWA endpoints
  const robotsRes = await fetch(`${baseUrl}/robots.txt`, { cache: "no-store" });
  assert.equal(robotsRes.status, 200, "Expected 200 on /robots.txt");
  const robotsText = await robotsRes.text();
  assert.match(robotsText, /Sitemap:/i);
  assert.match(robotsText, /Disallow:\s*\/trips/i);

  const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`, { cache: "no-store" });
  assert.equal(sitemapRes.status, 200, "Expected 200 on /sitemap.xml");
  const sitemapXml = await sitemapRes.text();
  assert.match(sitemapXml, /\/privacidade/);
  assert.match(sitemapXml, /\/termos/);
  assert.match(sitemapXml, /\/demo/);

  const ogRes = await fetch(`${baseUrl}/opengraph-image`, { cache: "no-store" });
  assert.equal(ogRes.status, 200, "Expected 200 on /opengraph-image");
  assert.match(ogRes.headers.get("content-type") ?? "", /image\/png/i);

  const appleIconRes = await fetch(`${baseUrl}/apple-touch-icon.png`, {
    cache: "no-store",
  });
  assert.equal(appleIconRes.status, 200, "Expected 200 on /apple-touch-icon.png");
  assert.match(appleIconRes.headers.get("content-type") ?? "", /image\/png/i);

  const manifestRes = await fetch(`${baseUrl}/manifest.webmanifest`, {
    cache: "no-store",
  });
  assert.equal(manifestRes.status, 200, "Expected 200 on /manifest.webmanifest");
  const manifestJson = await manifestRes.json();
  assert.match(String(manifestJson.name ?? ""), /ViTrip/i);

  return {
    ...evidenceLight,
    darkPngPath: evidenceDark.pngPath,
  };
}

async function driveDemoNavigation(page, baseUrl, outDir, vpName) {
  await page.goto(`${baseUrl}/login`, { waitUntil: "networkidle" });
  const demoLink = page.getByRole("link", { name: /Ver Demonstração/i });
  await demoLink.waitFor({ state: "visible" });
  await demoLink.click();
  await page.waitForURL(/\/demo/);

  // Verify unified 5-tab selector: Mapa, Restaurantes, Essenciais, Carteira, Docs
  const mainTablist = page.getByRole("tablist", {
    name: /Seções da viagem de demonstração/i,
  });
  await mainTablist.waitFor({ state: "visible" });
  const tabCount = await mainTablist.getByRole("tab").count();
  assert.equal(tabCount, 5, `Expected 5 unified tabs on /demo, got ${tabCount}`);

  for (const label of ["Mapa", "Restaurantes", "Essenciais", "Carteira", "Docs"]) {
    await mainTablist
      .getByRole("tab", { name: new RegExp(label, "i") })
      .waitFor({ state: "visible" });
  }

  // On Mapa tab: verify zero duplicated stop list below map on mobile 390x844
  await page.getByTestId("vitrip-leaflet-map").waitFor({ state: "visible" });
  await page.getByTestId("itinerary-bottom-sheet").waitFor({ state: "visible" });
  if (vpName === "mobile") {
    const railVisible = await page.getByTestId("map-stop-rail").isVisible();
    assert.equal(
      railVisible,
      false,
      "Desktop stop rail must stay hidden on mobile 390x844 to avoid duplicating the bottom sheet"
    );
  } else {
    await page.getByTestId("map-stop-rail").waitFor({ state: "visible" });
  }
  await assertNoOverflow(page, `${vpName}-demo-mapa-light`);

  // Terracotta notification dot must be visible on Essenciais before marking as read
  await page.getByTestId("demo-tab-dot-essentials").waitFor({ state: "visible" });

  // Open Essenciais tab
  await mainTablist.getByRole("tab", { name: /Essenciais/i }).click();
  assert.match(page.url(), /\?tab=essentials/);
  await page.getByTestId("trip-essentials-tab").waitFor({ state: "visible" });
  await page.getByTestId("essentials-notices-banner").waitFor({ state: "visible" });

  // Click "Marcar como lido" -> terracotta dot disappears and notice collapses
  await page.getByTestId("essentials-mark-read-btn").click();
  await page.getByTestId("essentials-notices-collapsed").waitFor({ state: "visible" });
  assert.equal(
    await page.getByTestId("demo-tab-dot-essentials").count(),
    0,
    "Terracotta dot on Essenciais tab should disappear after clicking Marcar como lido"
  );

  // Packing list interaction: toggle first item & add a new item
  const packingBefore = await page
    .getByTestId("packing-progress-counter")
    .innerText();
  await page
    .getByTestId("essentials-packing-section")
    .locator('[role="checkbox"]')
    .first()
    .click();
  const packingAfter = await page
    .getByTestId("packing-progress-counter")
    .innerText();
  assert.notEqual(
    packingAfter,
    packingBefore,
    "Packing progress counter did not update after toggling an item"
  );

  await page.getByTestId("packing-add-toggle-btn").click();
  await page.locator("#new-packing-label").fill("Adaptador universal tipo C");
  await page.getByTestId("packing-submit-btn").click();
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="essentials-packing-section"]');
    return Boolean(el?.textContent?.includes("Adaptador universal tipo C"));
  });

  // Reservations interaction: toggle existing reservation or add a new one
  const resSection = page.getByTestId("essentials-reservations-section");
  await resSection.waitFor({ state: "visible" });
  const existingToggle = resSection.locator('[data-testid^="reservation-toggle-"]').first();
  if ((await existingToggle.count()) > 0) {
    const beforeState = await existingToggle.getAttribute("aria-pressed");
    await existingToggle.click();
    const afterState = await existingToggle.getAttribute("aria-pressed");
    assert.notEqual(
      afterState,
      beforeState,
      "Reservation status toggle did not change state"
    );
  }
  await page.getByTestId("reservation-add-toggle-btn").click();
  await page.locator("#new-res-title").fill("Jantar no Bairro Alto");
  await page.getByTestId("reservation-submit-btn").click();
  await page.waitForFunction(() => {
    const el = document.querySelector(
      '[data-testid="essentials-reservations-section"]'
    );
    return Boolean(el?.textContent?.includes("Jantar no Bairro Alto"));
  });
  await assertNoOverflow(page, `${vpName}-demo-essentials-light`);

  // Check Restaurantes, Docs and Carteira tabs + URL reload sync
  await mainTablist.getByRole("tab", { name: /Restaurantes/i }).click();
  await page.getByTestId("trip-dining-tab").waitFor({ state: "visible" });
  await assertNoOverflow(page, `${vpName}-demo-dining-light`);

  await mainTablist.getByRole("tab", { name: /Docs/i }).click();
  assert.match(page.url(), /\?tab=documents/);
  await page.getByTestId("demo-revalidate-btn").waitFor({ state: "visible" });
  await assertNoOverflow(page, `${vpName}-demo-docs-light`);

  await mainTablist.getByRole("tab", { name: /Carteira/i }).click();
  assert.match(page.url(), /\?tab=wallet/);
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(
    await mainTablist
      .getByRole("tab", { name: /Carteira/i })
      .getAttribute("aria-selected"),
    "true"
  );
  await assertNoOverflow(page, `${vpName}-demo-wallet-light`);

  // Dark mode verification on /demo
  await setThemeAndReload(page, "dark");
  await assertNoOverflow(page, `${vpName}-demo-dark`);
  const evidence = await captureEvidence(page, outDir, `${vpName}-demo-navigation`);

  // Restore light theme & verify header logo returns to public landing /
  await setThemeAndReload(page, "light");
  await page.getByTestId("header-logo-link").click();
  await page.waitForURL((url) => url.pathname === "/");
  return evidence;
}

async function driveWeatherExchangePulse(page, baseUrl, outDir, vpName) {
  const badRes = await fetch(`${baseUrl}/api/weather?q=a`);
  assert.equal(
    badRes.status,
    400,
    `Expected 400 on /api/weather?q=a, got ${badRes.status}`
  );
  const okRes = await fetch(`${baseUrl}/api/weather?q=Roma`);
  assert.equal(
    okRes.status,
    200,
    `Expected 200 on /api/weather?q=Roma, got ${okRes.status}`
  );

  // Legacy ?tab=summary maps seamlessly to Essenciais
  await page.goto(`${baseUrl}/demo?tab=summary`, { waitUntil: "networkidle" });
  await page.getByTestId("exchange-rates-strip").waitFor({ state: "visible" });
  await page.getByTestId("weather-pulse-strip").waitFor({ state: "visible" });

  await page.getByTestId("weather-manual-toggle-btn").click();
  await page.getByRole("button", { name: "Roma" }).click();
  await page.getByTestId("weather-spot-manual").waitFor({ state: "visible" });

  // Verify localStorage persistence across reload (even while collapsed)
  await page.reload({ waitUntil: "networkidle" });
  await page.getByTestId("weather-spot-manual").waitFor({ state: "visible" });
  assert.match(await page.getByTestId("weather-spot-manual").innerText(), /Roma/);

  // Free-text city search
  await page.getByTestId("weather-manual-toggle-btn").click();
  await page.locator("#weather-manual-city").fill("Orlando");
  await page.getByTestId("weather-manual-submit-btn").click();
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="weather-spot-manual"]');
    return Boolean(el?.textContent?.includes("Orlando"));
  });

  await assertNoOverflow(page, `${vpName}-weather`);
  const evidence = await captureEvidence(
    page,
    outDir,
    `${vpName}-weather-exchange-pulse`
  );

  // Clear manual city and confirm removal
  await page.getByTestId("weather-manual-clear-btn").click();
  await page.getByTestId("weather-spot-manual").waitFor({ state: "detached" });
  return evidence;
}

async function driveHotelsMultistay(page, baseUrl, outDir, vpName) {
  // Legacy ?tab=hotels must redirect seamlessly to Carteira (no dedicated Hotéis tab)
  await page.goto(`${baseUrl}/demo?tab=hotels`, { waitUntil: "networkidle" });
  const hotelsTabCount = await page.getByRole("tab", { name: /^Hotéis/i }).count();
  assert.equal(hotelsTabCount, 0, "Dedicated Hotéis tab should be removed");

  await page.getByTestId("wallet-lodging-section").waitFor({ state: "visible" });
  const text = await page.getByTestId("wallet-lodging-section").innerText();
  assert.match(text, /Lisboa/);
  assert.match(text, /Sintra/);
  assert.match(text, /Hotel Chiado Terraço/);
  assert.doesNotMatch(text, /Opção [A-D]/i);

  // Inline edit hotel directly inside Carteira
  await page.getByTestId("edit-hotel-demo-hotel-b").click();
  await page.locator("#wallet-hotel-name").fill("Hotel Chiado Editado");
  await page.getByTestId("wallet-hotel-save-btn").click();
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="wallet-lodging-section"]');
    return Boolean(el?.textContent?.includes("Hotel Chiado Editado"));
  });

  await page.getByRole("tab", { name: /Restaurantes/i }).click();
  await page.getByTestId("trip-dining-tab").waitFor({ state: "visible" });
  await page.getByTestId("dining-view-all").click();
  await page.getByTestId("dining-all-list").waitFor({ state: "visible" });
  await page.getByTestId("dining-filter-fine_dining").click();
  assert.match(
    await page.getByTestId("dining-all-list").innerText(),
    /Incomum|Feitoria/
  );
  await page.getByTestId("dining-view-by-day").click();

  await assertNoOverflow(page, `${vpName}-hotels`);
  return captureEvidence(page, outDir, `${vpName}-hotels-multistay`);
}

async function driveItineraryMap(page, baseUrl, outDir, vpName) {
  await page.goto(`${baseUrl}/demo`, { waitUntil: "networkidle" });
  const mapEl = page.getByTestId("vitrip-leaflet-map");
  await mapEl.waitFor({ state: "visible" });
  await page.getByTestId("itinerary-bottom-sheet").waitFor({ state: "visible" });
  await page.getByTestId("map-open-day-route-btn").waitFor({ state: "visible" });
  await page.getByTestId("day-visited-counter").waitFor({ state: "visible" });

  // Verify clean Esri Light tiles (zero CartoDB API KEY REQUIRED watermark)
  const lightProvider = await mapEl.getAttribute("data-tile-provider");
  assert.ok(
    lightProvider === "esri-light" || lightProvider === "osm",
    `Expected clean Esri/OSM tiles in light mode, got "${lightProvider}"`
  );
  const cartoTileCount = await mapEl.locator('img[src*="basemaps.cartocdn.com"]').count();
  assert.equal(cartoTileCount, 0, "CartoDB tiles with API KEY REQUIRED watermark must not be loaded");

  // Mobile must not duplicate the stop list below the map
  if (vpName === "mobile") {
    assert.equal(
      await page.getByTestId("map-stop-rail").isVisible(),
      false,
      "map-stop-rail must stay hidden on mobile 390x844"
    );
  } else {
    await page.getByTestId("map-stop-rail").waitFor({ state: "visible" });
  }

  // Route URL should NOT include hotel and should omit origin (current location)
  const routeHrefBefore = await page
    .getByTestId("map-open-day-route-btn")
    .getAttribute("href");
  assert.ok(routeHrefBefore, "Missing day route href");
  assert.ok(
    !routeHrefBefore.includes("origin="),
    "Route should start from current location"
  );
  assert.ok(
    !routeHrefBefore.includes("Hotel+Chiado"),
    "Hotel must not be in day route"
  );

  // Verify visited checkbox updates counter AND removes stop from route URL
  const beforeCounter = await page.getByTestId("day-visited-counter").innerText();
  const firstCheckbox = page
    .locator('[role="checkbox"][aria-label*="visitada"]')
    .first();
  await firstCheckbox.click();
  const afterCounter = await page.getByTestId("day-visited-counter").innerText();
  assert.notEqual(afterCounter, beforeCounter, "Visited counter did not update");

  const routeHrefAfter = await page
    .getByTestId("map-open-day-route-btn")
    .getAttribute("href");
  assert.ok(
    routeHrefAfter && routeHrefAfter !== routeHrefBefore,
    "Visited stop was not removed from day route URL"
  );

  await assertNoOverflow(page, `${vpName}-map-day1-light`);
  const evidenceLight = await captureEvidence(
    page,
    outDir,
    `${vpName}-itinerary-map-light`
  );

  // Switch to Dia 3 (Sintra)
  await page.getByRole("tab", { name: /Dia 3/i }).click();
  await page.waitForFunction(() => document.body.innerText.includes("Sintra"));
  await assertNoOverflow(page, `${vpName}-map-day3-light`);

  // Verify clean Esri Dark Gray tiles in Dark mode
  await setThemeAndReload(page, "dark");
  const darkMapEl = page.getByTestId("vitrip-leaflet-map");
  await darkMapEl.waitFor({ state: "visible" });
  const darkProvider = await darkMapEl.getAttribute("data-tile-provider");
  assert.ok(
    darkProvider === "esri-dark" || darkProvider === "osm",
    `Expected clean Esri Dark Gray (or OSM dark fallback) in dark mode, got "${darkProvider}"`
  );
  const darkCartoTileCount = await darkMapEl.locator('img[src*="basemaps.cartocdn.com"]').count();
  assert.equal(darkCartoTileCount, 0, "CartoDB dark tiles with watermark must not be loaded");
  await assertNoOverflow(page, `${vpName}-map-dark`);
  const evidenceDark = await captureEvidence(
    page,
    outDir,
    `${vpName}-itinerary-map-dark`
  );

  await setThemeAndReload(page, "light");
  return {
    ...evidenceLight,
    darkPngPath: evidenceDark.pngPath,
  };
}

async function driveApiAuthGuards(page, baseUrl, outDir, vpName) {
  // 1. 401 on protected API routes without session
  const cronRes = await fetch(`${baseUrl}/api/cron/daily-pulse`, {
    cache: "no-store",
  });
  assert.equal(cronRes.status, 401, `Expected 401 on /api/cron/daily-pulse, got ${cronRes.status}`);

  const nextTripRes = await fetch(`${baseUrl}/api/next-trip`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.equal(nextTripRes.status, 401, `Expected 401 on POST /api/next-trip, got ${nextTripRes.status}`);

  const testKeyRes = await fetch(`${baseUrl}/api/settings/test-key`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.equal(testKeyRes.status, 401, `Expected 401 on POST /api/settings/test-key, got ${testKeyRes.status}`);

  const docDownloadRes = await fetch(
    `${baseUrl}/api/trips/00000000-0000-0000-0000-000000000001/documents/00000000-0000-0000-0000-000000000002/download`,
    { cache: "no-store" }
  );
  assert.equal(
    docDownloadRes.status,
    401,
    `Expected 401 on private PDF download route, got ${docDownloadRes.status}`
  );

  // /api/settings/ai-status is intentionally safe-public for AiStatusProvider (returns authenticated: false, never leaks keys)
  const aiStatusRes = await fetch(`${baseUrl}/api/settings/ai-status`, {
    cache: "no-store",
  });
  assert.ok(
    aiStatusRes.status === 401 || aiStatusRes.status === 200,
    `Unexpected status on /api/settings/ai-status: ${aiStatusRes.status}`
  );
  if (aiStatusRes.status === 200) {
    const aiStatusJson = await aiStatusRes.json();
    assert.equal(aiStatusJson.authenticated, false, "ai-status must report authenticated=false without session");
    assert.equal(aiStatusJson.keyLast4, null, "ai-status must not leak keyLast4 without session");
    assert.equal(
      Array.isArray(aiStatusJson.providers) ? aiStatusJson.providers.length : 0,
      0,
      "ai-status must not leak providers without session"
    );
  }

  // 2. Protected App Router pages redirect to /login without session
  for (const protectedRoute of ["/passport", "/trips", "/settings", "/next-trip"]) {
    const res = await fetch(`${baseUrl}${protectedRoute}`, {
      redirect: "manual",
      cache: "no-store",
    });
    assert.ok(
      res.status === 307 || res.status === 302 || res.status === 303,
      `Expected redirect on ${protectedRoute}, got ${res.status}`
    );
    const location = res.headers.get("location") ?? "";
    assert.match(
      location,
      /\/login/,
      `Expected ${protectedRoute} to redirect to /login, got "${location}"`
    );
  }

  // Verify real browser navigation redirect on /passport -> /login
  await page.goto(`${baseUrl}/passport`, { waitUntil: "networkidle" });
  assert.match(page.url(), /\/login/);
  await assertNoOverflow(page, `${vpName}-auth-redirect-login`);
  return captureEvidence(page, outDir, `${vpName}-api-auth-guards`);
}

const FEATURE_DRIVERS = {
  "landing-seo-legal": driveLandingSeoLegal,
  "demo-navigation": driveDemoNavigation,
  "itinerary-map": driveItineraryMap,
  "api-auth-guards": driveApiAuthGuards,
  "weather-exchange-pulse": driveWeatherExchangePulse,
  "hotels-multistay": driveHotelsMultistay,
};

async function cmdDrive(flags) {
  const state = readState(flags["state-file"]);
  const feature = String(flags.feature ?? "");
  const driver = FEATURE_DRIVERS[feature];
  if (!driver) {
    throw new Error(
      `Unknown --feature "${feature}". Available: ${Object.keys(FEATURE_DRIVERS).join(", ")}`
    );
  }
  const outDir = path.resolve(
    String(flags["out-dir"] ?? path.join(ROOT, "test-results", "verify-vitrip", feature))
  );
  const vpMode = String(flags.viewport ?? "both");
  const viewports =
    vpMode === "mobile"
      ? [{ name: "mobile", width: 390, height: 844 }]
      : vpMode === "desktop"
        ? [{ name: "desktop", width: 1280, height: 800 }]
        : [
            { name: "mobile", width: 390, height: 844 },
            { name: "desktop", width: 1280, height: 800 },
          ];

  const browser = await launchBrowser();
  const runs = [];
  try {
    for (const vp of viewports) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();
      const consoleErrors = [];
      const pageErrors = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => pageErrors.push(err.message));

      const evidence = await driver(page, state.baseUrl, outDir, vp.name);
      assert.equal(
        consoleErrors.length,
        0,
        `Console errors on ${vp.name}: ${consoleErrors.join(" | ")}`
      );
      assert.equal(
        pageErrors.length,
        0,
        `Page errors on ${vp.name}: ${pageErrors.join(" | ")}`
      );
      runs.push({
        viewport: `${vp.width}x${vp.height}`,
        consoleErrors: 0,
        pageErrors: 0,
        ...evidence,
      });
      await context.close();
    }
  } finally {
    await browser.close();
  }

  const reportPath = path.join(outDir, "report.json");
  const report = {
    ok: true,
    feature,
    baseUrl: state.baseUrl,
    buildId: state.buildId,
    ranAt: new Date().toISOString(),
    runs,
  };
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ...report, reportPath }, null, 2));
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
  if (command === "launch") return cmdLaunch(flags);
  if (command === "doctor") return cmdDoctor(flags);
  if (command === "drive") return cmdDrive(flags);
  if (command === "cleanup") return cmdCleanup(flags);
  throw new Error(
    "Usage: verify-vitrip.mjs <launch|doctor|drive|cleanup> [options]"
  );
}

main().catch((err) => {
  console.error(err?.stack || String(err));
  process.exit(1);
});
