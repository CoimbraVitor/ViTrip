import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
  CreateVisitedPlaceInput,
  PassportRepository,
  VisitedPlace,
} from "@/domain/passport";
import {
  addManualVisitedPlace,
  addVisitedPlaceSchema,
  deleteVisitedPlaceSchema,
  removeManualVisitedPlace,
} from "./passport-schemas";

function createMemoryRepo(): PassportRepository & { items: VisitedPlace[] } {
  const items: VisitedPlace[] = [];
  return {
    items,
    async listByUser(userId: string) {
      return items.filter((item) => item.userId === userId);
    },
    async create(userId: string, input: CreateVisitedPlaceInput) {
      const created: VisitedPlace = {
        id: "11111111-1111-4111-8111-111111111111",
        userId,
        countryCode: input.countryCode,
        countryName: input.countryName,
        city: input.city,
        visitedMonth: input.visitedMonth,
        visitedYear: input.visitedYear,
        tripId: input.tripId ?? null,
        createdAt: "2026-06-01T00:00:00Z",
      };
      items.push(created);
      return created;
    },
    async remove(userId: string, placeId: string) {
      const idx = items.findIndex(
        (item) => item.userId === userId && item.id === placeId
      );
      if (idx >= 0) items.splice(idx, 1);
    },
  };
}

describe("passport application schemas & use cases", () => {
  it("validates valid visited place input with optional month and year", () => {
    const parsed = addVisitedPlaceSchema.parse({
      country: "Portugal",
      countryCode: "PT",
      city: "Lisboa",
      visitedMonth: "9",
      visitedYear: "2025",
    });
    assert.equal(parsed.country, "Portugal");
    assert.equal(parsed.city, "Lisboa");
    assert.equal(parsed.visitedMonth, 9);
    assert.equal(parsed.visitedYear, 2025);
  });

  it("rejects month without year and invalid country names", () => {
    assert.throws(() =>
      addVisitedPlaceSchema.parse({
        country: "Portugal",
        city: "Porto",
        visitedMonth: "5",
        visitedYear: "",
      })
    );

    assert.throws(() =>
      addVisitedPlaceSchema.parse({
        country: "País Inventado XYZ",
        city: "Cidade",
        visitedMonth: "",
        visitedYear: "",
      })
    );
  });

  it("adds and removes manual visited places resolving canonical Portuguese country name", async () => {
    const repo = createMemoryRepo();
    const created = await addManualVisitedPlace(repo, "user-1", {
      country: "Uruguay",
      city: "Montevidéu",
      visitedMonth: 5,
      visitedYear: 2026,
    });

    assert.equal(created.countryCode, "UY");
    assert.equal(created.countryName, "Uruguai");
    assert.equal(created.city, "Montevidéu");
    assert.equal(repo.items.length, 1);

    await removeManualVisitedPlace(repo, "user-1", created.id);
    assert.equal(repo.items.length, 0);
  });

  it("rejects non-UUID placeId on delete", () => {
    assert.throws(() =>
      deleteVisitedPlaceSchema.parse({ placeId: "not-a-uuid" })
    );
  });
});
