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
    pass: Boolean(health?.status === "ok" && health?.app === "vitrip" && health?.mockAi === true),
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
  const channels = process.platform === "win32" ? ["msedge", "chrome", undefined] : ["chrome", undefined];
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
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1
  );
  assert.equal(overflow, false, `Horizontal overflow detected (${label})`);
}

async function driveDemoNavigation(page, baseUrl, outDir, vpName) {
  await page.goto(`${baseUrl}/login`, { waitUntil: "networkidle" });
  const demoLink = page.getByRole("link", { name: /Ver Demonstração/i });
  await demoLink.waitFor({ state: "visible" });
  await demoLink.click();
  await page.waitForURL(/\/demo/);

  await page.getByRole("tab", { name: "Carteira" }).click();
  assert.match(page.url(), /\?tab=wallet/);
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(
    await page.getByRole("tab", { name: "Carteira" }).getAttribute("aria-selected"),
    "true"
  );

  // Dark mode toggle & overflow check
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await assertNoOverflow(page, `${vpName}-dark`);
  const evidence = await captureEvidence(page, outDir, `${vpName}-demo-navigation`);

  // Header logo returns to home (/ -> /login when unauthenticated)
  await page.getByTestId("header-logo-link").click();
  await page.waitForURL(/\/login$/);
  return evidence;
}

async function driveWeatherExchangePulse(page, baseUrl, outDir, vpName) {
  const badRes = await fetch(`${baseUrl}/api/weather?q=a`);
  assert.equal(badRes.status, 400, `Expected 400 on /api/weather?q=a, got ${badRes.status}`);
  const okRes = await fetch(`${baseUrl}/api/weather?q=Roma`);
  assert.equal(okRes.status, 200, `Expected 200 on /api/weather?q=Roma, got ${okRes.status}`);

  await page.goto(`${baseUrl}/demo?tab=summary`, { waitUntil: "networkidle" });
  await page.getByTestId("exchange-rates-strip").waitFor({ state: "visible" });
  await page.getByTestId("weather-pulse-strip").waitFor({ state: "visible" });

  await page.getByTestId("weather-manual-toggle-btn").click();
  await page.getByRole("button", { name: "Roma" }).click();
  await page.getByTestId("weather-spot-manual").waitFor({ state: "visible" });

  // Verify localStorage persistence across reload (even while collapsed)
  await page.reload({ waitUntil: "networkidle" });
  await page.getByTestId("weather-spot-manual").waitFor({ state: "visible" });
  assert.match(
    await page.getByTestId("weather-spot-manual").innerText(),
    /Roma/
  );

  // Free-text city search
  await page.getByTestId("weather-manual-toggle-btn").click();
  await page.locator("#weather-manual-city").fill("Orlando");
  await page.getByTestId("weather-manual-submit-btn").click();
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="weather-spot-manual"]');
    return Boolean(el?.textContent?.includes("Orlando"));
  });

  await assertNoOverflow(page, `${vpName}-weather`);
  const evidence = await captureEvidence(page, outDir, `${vpName}-weather-exchange-pulse`);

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

  await page.getByRole("tab", { name: /^Restaurantes/i }).click();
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
  // Mapa & Roteiro is now the primary 1st tab on /demo
  await page.getByTestId("vitrip-leaflet-map").waitFor({ state: "visible" });
  await page.getByTestId("map-stop-rail").waitFor({ state: "visible" });
  await page.getByTestId("map-open-day-route-btn").waitFor({ state: "visible" });
  await page.getByTestId("day-visited-counter").waitFor({ state: "visible" });

  // Route URL should NOT include hotel and should omit origin (current location)
  const routeHrefBefore = await page
    .getByTestId("map-open-day-route-btn")
    .getAttribute("href");
  assert.ok(routeHrefBefore, "Missing day route href");
  assert.ok(!routeHrefBefore.includes("origin="), "Route should start from current location");
  assert.ok(!routeHrefBefore.includes("Hotel+Chiado"), "Hotel must not be in day route");

  // Verify visited checkbox updates counter AND removes stop from route URL
  const beforeCounter = await page.getByTestId("day-visited-counter").innerText();
  const firstCheckbox = page.locator('[role="checkbox"][aria-label*="visitada"]').first();
  await firstCheckbox.click();
  const afterCounter = await page.getByTestId("day-visited-counter").innerText();
  assert.notEqual(afterCounter, beforeCounter, "Visited counter did not update");

  const routeHrefAfter = await page
    .getByTestId("map-open-day-route-btn")
    .getAttribute("href");
  assert.ok(routeHrefAfter && routeHrefAfter !== routeHrefBefore, "Visited stop was not removed from day route URL");

  // Capture Dia 1 (Lisboa) with labeled editorial map + stop rail, then verify Dia 3 (Sintra) switch
  await assertNoOverflow(page, `${vpName}-map-day1`);
  const evidence = await captureEvidence(page, outDir, `${vpName}-itinerary-map`);

  await page.getByRole("tab", { name: /Dia 3/i }).click();
  await page.waitForFunction(() => document.body.innerText.includes("Sintra"));
  await assertNoOverflow(page, `${vpName}-map-day3`);
  return evidence;
}

async function driveNextTripAi(page, baseUrl, outDir, vpName) {
  await page.goto(`${baseUrl}/demo?tab=nextTrip`, { waitUntil: "networkidle" });
  await page.locator("#next-origin").fill("Juiz de Fora, MG");
  await page.locator("#next-budget").selectOption("low");
  await page.locator('input[type="checkbox"]').uncheck();
  await page.getByTestId("next-trip-generate-btn").click();

  await page.getByTestId("next-trip-result").first().waitFor({ state: "visible" });
  const text1 = await page.getByTestId("next-trip-result").first().innerText();
  assert.match(text1, /Tiradentes/);
  assert.match(text1, /Passagem \/ Transporte/);
  assert.match(text1, /O que fazer lá/);

  const mapsLinks = await page
    .getByTestId("next-trip-activities-1")
    .first()
    .locator('a[href^="https://www.google.com/maps/search/"]')
    .count();
  assert.ok(mapsLinks >= 4, `Expected >=4 Google Maps links, got ${mapsLinks}`);

  // Switch to flexible + no car and verify distinct suggestions
  await page.locator("#next-budget").selectOption("flexible");
  await page.locator('input[type="checkbox"]').check();
  await page.getByTestId("next-trip-generate-btn").click();
  await page.waitForFunction(
    () => document.querySelectorAll('[data-testid="next-trip-result"]').length >= 2
  );
  const text2 = await page.getByTestId("next-trip-result").first().innerText();
  assert.match(text2, /Santiago/);

  await assertNoOverflow(page, `${vpName}-next-trip`);
  return captureEvidence(page, outDir, `${vpName}-next-trip-ai`);
}

const FEATURE_DRIVERS = {
  "demo-navigation": driveDemoNavigation,
  "weather-exchange-pulse": driveWeatherExchangePulse,
  "hotels-multistay": driveHotelsMultistay,
  "itinerary-map": driveItineraryMap,
  "next-trip-ai": driveNextTripAi,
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
