import test from "node:test";
import assert from "node:assert/strict";
import {
  buildItineraryDaySchedules,
  extractHotelNeighborhood,
  formatDaySchedulesForPrompt,
  getWeekdayForIsoDate,
} from "./itinerary-calendar";

test("getWeekdayForIsoDate computes exact UTC pt-BR weekdays without timezone drift", () => {
  // 2027-01-15 is Friday; 2027-01-18 is Monday
  const fri = getWeekdayForIsoDate("2027-01-15");
  assert.ok(fri);
  assert.equal(fri.weekday, "Sexta-feira");
  assert.equal(fri.weekdayShort, "Sex");
  assert.equal(fri.isMonday, false);
  assert.equal(fri.isWeekend, false);

  const sat = getWeekdayForIsoDate("2027-01-16");
  assert.equal(sat?.weekday, "Sábado");
  assert.equal(sat?.isWeekend, true);

  const mon = getWeekdayForIsoDate("2027-01-18");
  assert.equal(mon?.weekday, "Segunda-feira");
  assert.equal(mon?.isMonday, true);
});

test("buildItineraryDaySchedules detects Montevideo -> Punta del Este transfer day and weekdays (15-22/01)", () => {
  const schedules = buildItineraryDaySchedules({
    startDate: "2027-01-15",
    targetDayNumbers: [1, 2, 3, 4, 5, 6, 7, 8],
    destination: "Montevidéu · Punta del Este",
    country: "Uruguai",
    tripLegs: [
      {
        city: "Montevidéu",
        country: "Uruguai",
        startDate: "2027-01-15",
        endDate: "2027-01-18",
      },
      {
        city: "Punta del Este",
        country: "Uruguai",
        startDate: "2027-01-18",
        endDate: "2027-01-22",
      },
    ],
    selectedHotels: [
      {
        name: "Smart Hotel Montevideo",
        city: "Montevidéu",
        address: "Andes 1240, Centro, Montevidéu, Uruguai",
        checkIn: "2027-01-15",
        checkOut: "2027-01-18",
      },
      {
        name: "Enjoy Punta del Este",
        city: "Punta del Este",
        address: "Rambla Claudio Williman, Playa Mansa, Punta del Este, Uruguai",
        checkIn: "2027-01-18",
        checkOut: "2027-01-22",
      },
    ],
  });

  assert.equal(schedules.length, 8);
  assert.equal(schedules[0].date, "2027-01-15");
  assert.equal(schedules[0].weekday, "Sexta-feira");
  assert.equal(schedules[0].city, "Montevidéu");
  assert.equal(schedules[0].isCityTransferDay, false);
  assert.equal(schedules[0].hotelNeighborhood, "Centro");

  // Day 4 = 2027-01-18 (Monday) is the transfer day from Montevidéu to Punta del Este
  assert.equal(schedules[3].date, "2027-01-18");
  assert.equal(schedules[3].weekday, "Segunda-feira");
  assert.equal(schedules[3].isMonday, true);
  assert.equal(schedules[3].isCityTransferDay, true);
  assert.equal(schedules[3].transferFromCity, "Montevidéu");
  assert.equal(schedules[3].city, "Punta del Este");
  assert.equal(schedules[3].hotelName, "Enjoy Punta del Este");
  assert.equal(schedules[3].hotelNeighborhood, "Playa Mansa");

  // Prompt formatting explicitly includes weekday, transfer and Monday warning
  const block = formatDaySchedulesForPrompt(schedules);
  assert.match(block, /Segunda-feira/);
  assert.match(block, /TROCA DE CIDADE: Montevidéu -> Punta del Este/);
  assert.match(block, /Playa Mansa/);
});

test("extractHotelNeighborhood skips street and country cleanly", () => {
  assert.equal(
    extractHotelNeighborhood("Rua Garrett 42, Chiado, 1200-204 Lisboa, Portugal", "Lisboa"),
    "Chiado"
  );
  assert.equal(
    extractHotelNeighborhood("20 Maresfield Gardens, Hampstead, London, United Kingdom", "London"),
    "Hampstead"
  );
});
