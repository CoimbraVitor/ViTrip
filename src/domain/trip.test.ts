import test from "node:test";
import assert from "node:assert/strict";
import {
  buildGoogleMapsUrl,
  buildUberUrl,
  formatTripDateRange,
  getSelectedHotel,
  nextHotelOptionLabel,
  selectHotelOptionInList,
  type HotelOption,
} from "./trip";

const sampleOptions: HotelOption[] = [
  {
    id: "opt-a",
    tripId: "trip-1",
    optionLabel: "A",
    hotelName: "Hotel Alpha",
    address: "Rua A, 10",
    latitude: 38.71,
    longitude: -9.14,
    checkIn: "2026-05-10",
    checkOut: "2026-05-14",
    priceTotal: 4200,
    currency: "BRL",
    mealPlan: "Café da manhã",
    notes: "",
    isSelected: false,
  },
  {
    id: "opt-b",
    tripId: "trip-1",
    optionLabel: "B",
    hotelName: "Hotel Beta",
    address: "Rua B, 20",
    latitude: 38.72,
    longitude: -9.15,
    checkIn: "2026-05-10",
    checkOut: "2026-05-14",
    priceTotal: 5100,
    currency: "BRL",
    mealPlan: "Café da manhã",
    notes: "",
    isSelected: true,
  },
];

test("getSelectedHotel returns the selected option or null", () => {
  assert.equal(getSelectedHotel(sampleOptions)?.id, "opt-b");
  assert.equal(getSelectedHotel([]), null);
});

test("selectHotelOptionInList switches selection exclusively", () => {
  const updated = selectHotelOptionInList(sampleOptions, "opt-a");
  assert.equal(updated.filter((o) => o.isSelected).length, 1);
  assert.equal(getSelectedHotel(updated)?.id, "opt-a");
});

test("nextHotelOptionLabel computes next unused letter", () => {
  assert.equal(nextHotelOptionLabel([]), "A");
  assert.equal(nextHotelOptionLabel(sampleOptions), "C");
});

test("formatTripDateRange formats same-year and cross-year ranges", () => {
  assert.equal(formatTripDateRange("2026-05-10", "2026-05-14"), "10/05 a 14/05/2026");
  assert.equal(
    formatTripDateRange("2026-12-29", "2027-01-04"),
    "29/12/2026 a 04/01/2027"
  );
});

test("deep-links encode coordinates and nicknames safely", () => {
  const maps = buildGoogleMapsUrl({
    latitude: 38.7139,
    longitude: -9.1334,
    query: "Castelo de São Jorge",
  });
  assert.ok(maps.includes("38.7139%2C-9.1334"));

  const uber = buildUberUrl({
    latitude: 38.7139,
    longitude: -9.1334,
    nickname: "Castelo de São Jorge",
  });
  assert.ok(uber.startsWith("https://m.uber.com/ul/?"));
  assert.ok(uber.includes("dropoff%5Blatitude%5D=38.7139"));
});
