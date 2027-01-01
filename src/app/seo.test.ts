import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { getSiteUrl } from "./site-url";
import robots from "./robots";
import sitemap from "./sitemap";

const ORIGINAL_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL;
const ORIGINAL_VERCEL_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL;

function restoreEnv() {
  if (ORIGINAL_SITE_URL === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_URL;
  } else {
    process.env.NEXT_PUBLIC_SITE_URL = ORIGINAL_SITE_URL;
  }
  if (ORIGINAL_VERCEL_URL === undefined) {
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
  } else {
    process.env.VERCEL_PROJECT_PRODUCTION_URL = ORIGINAL_VERCEL_URL;
  }
}

describe("SEO technical helpers", () => {
  afterEach(() => {
    restoreEnv();
  });

  it("falls back to https://vitrip.vercel.app when env vars are unset", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    assert.equal(getSiteUrl(), "https://vitrip.vercel.app");
  });

  it("prefers NEXT_PUBLIC_SITE_URL over VERCEL_PROJECT_PRODUCTION_URL and strips trailing slash", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://vitrip.example.com/";
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "other.vercel.app";
    assert.equal(getSiteUrl(), "https://vitrip.example.com");
  });

  it("normalizes VERCEL_PROJECT_PRODUCTION_URL without protocol", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "vitrip-prod.vercel.app";
    assert.equal(getSiteUrl(), "https://vitrip-prod.vercel.app");
  });

  it("allows public pages and blocks private routes in robots.ts", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules;

    assert.deepEqual(rules.allow, ["/", "/demo", "/privacidade", "/termos"]);
    assert.deepEqual(rules.disallow, [
      "/trips",
      "/settings",
      "/passport",
      "/next-trip",
      "/api",
      "/offline",
      "/travelers",
    ]);
    assert.equal(config.sitemap, "https://vitrip.vercel.app/sitemap.xml");
  });

  it("lists all four public routes in sitemap.ts with priorities", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    const entries = sitemap();
    const urls = entries.map((entry) => entry.url);

    assert.deepEqual(urls, [
      "https://vitrip.vercel.app/",
      "https://vitrip.vercel.app/demo",
      "https://vitrip.vercel.app/privacidade",
      "https://vitrip.vercel.app/termos",
    ]);
    assert.equal(entries[0]?.priority, 1);
    assert.equal(entries[1]?.priority, 0.8);
    assert.ok(entries.every((entry) => entry.lastModified instanceof Date));
  });
});
