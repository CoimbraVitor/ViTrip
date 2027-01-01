import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  normalizeCity,
  type CreateVisitedPlaceInput,
  type PassportRepository,
  type UpdateVisitedPlaceInput,
  type VisitedPlace,
} from "@/domain/passport";
import {
  addManualVisitedPlace,
  addManualVisitedPlacesBatch,
  addVisitedPlaceSchema,
  addVisitedPlacesBatchSchema,
  deleteVisitedPlaceSchema,
  removeManualVisitedPlace,
  updateManualVisitedPlace,
  updateVisitedPlaceSchema,
} from "./passport-schemas";

function createMemoryRepo(): PassportRepository & { items: VisitedPlace[] } {
  const items: VisitedPlace[] = [];
  let seq = 1;
  return {
    items,
    async listByUser(userId: string) {
      return items.filter((item) => item.userId === userId);
    },
    async create(userId: string, input: CreateVisitedPlaceInput) {
      const created: VisitedPlace = {
        id: `11111111-1111-4111-8111-${String(seq++).padStart(12, "0")}`,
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
    async createMany(userId: string, inputs: CreateVisitedPlaceInput[]) {
      const inserted: VisitedPlace[] = [];
      for (const input of inputs) {
        const exists = items.some(
          (item) =>
            item.userId === userId &&
            item.countryCode === input.countryCode &&
            normalizeCity(item.city) === normalizeCity(input.city)
        );
        if (exists) continue;
        const created: VisitedPlace = {
          id: `22222222-2222-4222-8222-${String(seq++).padStart(12, "0")}`,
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
        inserted.push(created);
      }
      return inserted;
    },
    async update(
      userId: string,
      placeId: string,
      input: UpdateVisitedPlaceInput
    ) {
      const idx = items.findIndex(
        (item) => item.userId === userId && item.id === placeId
      );
      if (idx < 0) {
        throw new Error("Não foi possível encontrar esse destino para edição.");
      }
      const updated: VisitedPlace = {
        ...items[idx],
        city: input.city,
        visitedMonth: input.visitedMonth,
        visitedYear: input.visitedYear,
      };
      items[idx] = updated;
      return updated;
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

  it("deduplicates multi-city batch ignoring accents, case and whitespace", async () => {
    const parsed = addVisitedPlacesBatchSchema.parse({
      country: "Reino Unido",
      countryCode: "GB",
      cities: ["  Londres ", "londres", "Edimburgo", "EDIMBURGO", "   "],
      visitedMonth: "5",
      visitedYear: "2026",
    });

    assert.deepEqual(parsed.cities, ["Londres", "Edimburgo"]);
    assert.equal(parsed.visitedMonth, 5);
    assert.equal(parsed.visitedYear, 2026);

    const repo = createMemoryRepo();
    const created = await addManualVisitedPlacesBatch(repo, "user-1", {
      country: "United Kingdom",
      countryCode: "GB",
      cities: ["Londres", "Edimburgo", "londres"],
      visitedMonth: 5,
      visitedYear: 2026,
    });

    assert.equal(created.length, 2);
    assert.equal(created[0].countryCode, "GB");
    assert.equal(created[0].countryName, "Reino Unido");
    assert.deepEqual(
      created.map((item) => item.city),
      ["Londres", "Edimburgo"]
    );
  });

  it("rejects empty batch, short city names, invalid country and month without year", () => {
    assert.throws(() =>
      addVisitedPlacesBatchSchema.parse({
        country: "Portugal",
        countryCode: "PT",
        cities: ["  ", ""],
        visitedMonth: "",
        visitedYear: "",
      })
    );

    assert.throws(() =>
      addVisitedPlacesBatchSchema.parse({
        country: "Portugal",
        countryCode: "PT",
        cities: ["A"],
        visitedMonth: "",
        visitedYear: "",
      })
    );

    assert.throws(() =>
      addVisitedPlacesBatchSchema.parse({
        country: "Portugal",
        countryCode: "PT",
        cities: ["Lisboa"],
        visitedMonth: "4",
        visitedYear: "",
      })
    );

    assert.throws(() =>
      addVisitedPlacesBatchSchema.parse({
        country: "Atlântida",
        countryCode: "",
        cities: ["Centro"],
        visitedMonth: "",
        visitedYear: "",
      })
    );
  });

  it("validates and applies inline visited place updates", async () => {
    const repo = createMemoryRepo();
    const created = await addManualVisitedPlace(repo, "user-1", {
      country: "Portugal",
      countryCode: "PT",
      city: "Lisboa",
      visitedMonth: 9,
      visitedYear: 2025,
    });

    const updated = await updateManualVisitedPlace(repo, "user-1", {
      placeId: created.id,
      city: "Sintra",
      visitedMonth: "10",
      visitedYear: "2025",
    });

    assert.equal(updated.id, created.id);
    assert.equal(updated.city, "Sintra");
    assert.equal(updated.visitedMonth, 10);
    assert.equal(updated.visitedYear, 2025);

    const clearedDate = await updateManualVisitedPlace(repo, "user-1", {
      placeId: created.id,
      city: "Cascais",
      visitedMonth: "",
      visitedYear: "",
    });
    assert.equal(clearedDate.city, "Cascais");
    assert.equal(clearedDate.visitedMonth, null);
    assert.equal(clearedDate.visitedYear, null);

    assert.throws(() =>
      updateVisitedPlaceSchema.parse({
        placeId: "invalid-uuid",
        city: "Porto",
        visitedMonth: "",
        visitedYear: "",
      })
    );

    assert.throws(() =>
      updateVisitedPlaceSchema.parse({
        placeId: created.id,
        city: "Porto",
        visitedMonth: "6",
        visitedYear: "",
      })
    );
  });

  it("rejects non-UUID placeId on delete", () => {
    assert.throws(() =>
      deleteVisitedPlaceSchema.parse({ placeId: "not-a-uuid" })
    );
  });
});
