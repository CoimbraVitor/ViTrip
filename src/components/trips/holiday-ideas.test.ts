import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  HOLIDAY_IDEAS,
  buildHolidayIdeaDraft,
  buildHolidayIdeaPlanUrl,
  partitionAndSortTrips,
} from "./holiday-ideas";

const UNICODE_EMOJI_RE =
  /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;

describe("HOLIDAY_IDEAS editorial integrity", () => {
  it("contains zero invented prices and zero Unicode emojis", () => {
    assert.ok(HOLIDAY_IDEAS.length >= 4);

    for (const idea of HOLIDAY_IDEAS) {
      const combinedText = [
        idea.title,
        idea.destination,
        idea.country,
        idea.daysLabel,
        idea.bestSeason,
        idea.vibeTag,
        idea.whyGo,
        ...idea.highlights,
      ].join(" ");

      assert.doesNotMatch(
        combinedText,
        /R\$|USD|EUR|US\$/i,
        `Ideia ${idea.id} não deve conter preços inventados`
      );
      assert.doesNotMatch(
        combinedText,
        UNICODE_EMOJI_RE,
        `Ideia ${idea.id} não deve conter emojis Unicode`
      );
      assert.ok(idea.countryCode.length === 2);
      assert.equal(idea.highlights.length, 3);
      assert.ok(idea.whyGo.length >= 60);
    }
  });

  it("builds a complete pre-fill draft and /trips?plan=1 URL", () => {
    const ouroPreto = HOLIDAY_IDEAS.find((i) => i.id === "ouro-preto");
    assert.ok(ouroPreto);

    const draft = buildHolidayIdeaDraft(ouroPreto);
    assert.equal(draft.title, "Ouro Preto & Tiradentes");
    assert.equal(draft.destination, "Ouro Preto");
    assert.equal(draft.country, "Brasil");
    assert.ok(draft.notes.includes(ouroPreto.bestSeason));
    assert.ok(draft.notes.includes(ouroPreto.highlights[0]));

    const url = buildHolidayIdeaPlanUrl(ouroPreto);
    const parsed = new URL(url, "https://vitrip.app");
    assert.equal(parsed.pathname, "/trips");
    assert.equal(parsed.searchParams.get("plan"), "1");
    assert.equal(parsed.searchParams.get("title"), ouroPreto.title);
    assert.equal(parsed.searchParams.get("destination"), ouroPreto.destination);
    assert.equal(parsed.searchParams.get("country"), ouroPreto.country);
    assert.equal(parsed.searchParams.get("notes"), draft.notes);
  });
});

describe("partitionAndSortTrips", () => {
  it("separates upcoming/ongoing from completed and orders by nearest date", () => {
    const refDate = new Date("2026-05-10T12:00:00Z");
    const trips = [
      {
        id: "far-future",
        status: "planning" as const,
        startDate: "2026-10-01",
        endDate: "2026-10-10",
      },
      {
        id: "completed-older",
        status: "completed" as const,
        startDate: "2025-02-01",
        endDate: "2025-02-08",
      },
      {
        id: "near-future",
        status: "confirmed" as const,
        startDate: "2026-06-05",
        endDate: "2026-06-12",
      },
      {
        id: "ongoing",
        status: "confirmed" as const,
        startDate: "2026-05-08",
        endDate: "2026-05-14",
      },
      {
        id: "completed-recent",
        status: "completed" as const,
        startDate: "2026-01-15",
        endDate: "2026-01-22",
      },
      {
        id: "past-unmarked",
        status: "planning" as const,
        startDate: "2026-04-01",
        endDate: "2026-04-05",
      },
    ];

    const { upcomingTrips, completedTrips } = partitionAndSortTrips(
      trips,
      refDate
    );

    assert.deepEqual(
      upcomingTrips.map((t) => t.id),
      ["ongoing", "near-future", "far-future", "past-unmarked"]
    );
    assert.deepEqual(
      completedTrips.map((t) => t.id),
      ["completed-recent", "completed-older"]
    );
  });
});
