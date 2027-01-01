import type { TripLeg } from "./trip";

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const PT_WEEKDAYS = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
] as const;

export const PT_WEEKDAYS_SHORT = [
  "Dom",
  "Seg",
  "Ter",
  "Qua",
  "Qui",
  "Sex",
  "Sáb",
] as const;

export type PtWeekday = (typeof PT_WEEKDAYS)[number];
export type PtWeekdayShort = (typeof PT_WEEKDAYS_SHORT)[number];

export interface WeekdayInfo {
  dayOfWeek: number;
  weekday: PtWeekday;
  weekdayShort: PtWeekdayShort;
  isWeekend: boolean;
  isMonday: boolean;
}

export interface DayScheduleHotelRef {
  name: string;
  city?: string;
  address?: string;
  checkIn?: string | null;
  checkOut?: string | null;
}

export interface DayScheduleContext {
  dayNumber: number;
  date: string | null;
  weekday: PtWeekday | null;
  weekdayShort: PtWeekdayShort | null;
  isWeekend: boolean;
  isMonday: boolean;
  city: string;
  country: string;
  isCityTransferDay: boolean;
  transferFromCity: string | null;
  hotelName: string | null;
  hotelNeighborhood: string | null;
}

function parseIsoUtcDate(iso: string): Date | null {
  const match = ISO_DATE_RE.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function addDaysToIsoDate(
  startIso: string,
  offsetDays: number
): string | null {
  const base = parseIsoUtcDate(startIso);
  if (!base) return null;
  const next = new Date(base.getTime() + offsetDays * 86_400_000);
  return next.toISOString().slice(0, 10);
}

export function getWeekdayForIsoDate(isoDate: string): WeekdayInfo | null {
  const parsed = parseIsoUtcDate(isoDate);
  if (!parsed) return null;
  const dayOfWeek = parsed.getUTCDay();
  return {
    dayOfWeek,
    weekday: PT_WEEKDAYS[dayOfWeek],
    weekdayShort: PT_WEEKDAYS_SHORT[dayOfWeek],
    isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
    isMonday: dayOfWeek === 1,
  };
}

function foldKey(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extracts a concise neighborhood/district hint from a hotel address without returning raw postal codes.
 */
export function extractHotelNeighborhood(
  address?: string | null,
  city?: string | null
): string | null {
  const raw = (address ?? "").trim();
  if (!raw) return null;

  const cityKey = foldKey(city ?? "");
  const segments = raw
    .split(",")
    .map((s) => s.replace(/\b\d{4,6}(?:-\d{3,4})?\b/g, "").trim())
    .filter((s) => s.length >= 3);

  if (segments.length === 0) return null;
  if (segments.length === 1) return segments[0].slice(0, 60);

  // Skip street line (index 0) and country/city at the end; prefer middle neighborhood segment
  const middle = segments.slice(1).filter((seg) => {
    const key = foldKey(seg);
    if (!key) return false;
    if (cityKey && (key === cityKey || key.includes(cityKey))) return false;
    if (
      /^(brasil|brazil|portugal|uruguai|uruguay|franca|france|reino unido|united kingdom|uk|argentina|italia|italy|espanha|spain|alemanha|germany|estados unidos|usa)$/.test(
        key
      )
    ) {
      return false;
    }
    return true;
  });

  if (middle.length > 0) {
    return middle[0].slice(0, 60);
  }
  return segments[0].slice(0, 60);
}

function resolveLegForDate(
  legs: readonly TripLeg[],
  dateIso: string | null
): {
  city: string;
  country: string;
  isTransfer: boolean;
  fromCity: string | null;
} | null {
  if (!dateIso || legs.length === 0) return null;

  const sorted = [...legs]
    .filter((l) => Boolean(l.city.trim()))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (sorted.length === 0) return null;

  // Check if this date is a transfer day where leg[i] ends and leg[i+1] starts
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    if (
      curr.startDate === dateIso &&
      prev.endDate === dateIso &&
      foldKey(prev.city) !== foldKey(curr.city)
    ) {
      return {
        city: curr.city.trim(),
        country: curr.country.trim(),
        isTransfer: true,
        fromCity: prev.city.trim(),
      };
    }
  }

  // Exact active night match (startDate <= date < endDate)
  const activeNight = sorted.find(
    (l) => dateIso >= l.startDate && dateIso < l.endDate
  );
  if (activeNight) {
    return {
      city: activeNight.city.trim(),
      country: activeNight.country.trim(),
      isTransfer: false,
      fromCity: null,
    };
  }

  // Inclusive range match (e.g. final departure day)
  const inclusive = sorted.find(
    (l) => dateIso >= l.startDate && dateIso <= l.endDate
  );
  if (inclusive) {
    return {
      city: inclusive.city.trim(),
      country: inclusive.country.trim(),
      isTransfer: false,
      fromCity: null,
    };
  }

  const last = sorted[sorted.length - 1];
  return {
    city: last.city.trim(),
    country: last.country.trim(),
    isTransfer: false,
    fromCity: null,
  };
}

function matchHotelForDay(
  hotels: readonly DayScheduleHotelRef[],
  dateIso: string | null,
  city: string
): DayScheduleHotelRef | null {
  if (hotels.length === 0) return null;

  if (dateIso) {
    const activeNight = hotels.find(
      (h) =>
        h.checkIn &&
        h.checkOut &&
        dateIso >= h.checkIn &&
        dateIso < h.checkOut
    );
    if (activeNight) return activeNight;

    const inclusive = hotels.find(
      (h) =>
        h.checkIn &&
        h.checkOut &&
        dateIso >= h.checkIn &&
        dateIso <= h.checkOut
    );
    if (inclusive) return inclusive;
  }

  const cityKey = foldKey(city);
  if (cityKey) {
    const byCity = hotels.find((h) => {
      const hCity = foldKey(h.city ?? "");
      const hAddr = foldKey(h.address ?? "");
      return (
        (hCity && (hCity === cityKey || hCity.includes(cityKey))) ||
        (hAddr && hAddr.includes(cityKey))
      );
    });
    if (byCity) return byCity;
  }

  return hotels.length === 1 ? hotels[0] : null;
}

/**
 * Builds deterministic calendar, weekday, city transfer (`tripLegs`), and hotel neighborhood
 * context for every target day of an itinerary.
 */
export function buildItineraryDaySchedules(params: {
  startDate: string;
  targetDayNumbers: readonly number[];
  destination: string;
  country: string;
  tripLegs?: readonly TripLeg[] | null;
  selectedHotels?: readonly DayScheduleHotelRef[] | null;
}): DayScheduleContext[] {
  const legs = (params.tripLegs ?? []).filter((l) => Boolean(l.city.trim()));
  const hotels = params.selectedHotels ?? [];
  let prevResolvedCity: string | null = null;

  return params.targetDayNumbers.map((dayNumber) => {
    const date = addDaysToIsoDate(params.startDate, dayNumber - 1);
    const weekdayInfo = date ? getWeekdayForIsoDate(date) : null;

    const legMatch = resolveLegForDate(legs, date);
    let city = legMatch?.city || params.destination.trim();
    const country = legMatch?.country || params.country.trim();
    let isCityTransferDay = legMatch?.isTransfer ?? false;
    let transferFromCity = legMatch?.fromCity ?? null;

    const hotel = matchHotelForDay(hotels, date, city);
    if (!legMatch && hotel?.city?.trim()) {
      city = hotel.city.trim();
    }

    if (
      !isCityTransferDay &&
      prevResolvedCity &&
      foldKey(prevResolvedCity) !== foldKey(city)
    ) {
      isCityTransferDay = true;
      transferFromCity = prevResolvedCity;
    }

    prevResolvedCity = city;

    return {
      dayNumber,
      date,
      weekday: weekdayInfo?.weekday ?? null,
      weekdayShort: weekdayInfo?.weekdayShort ?? null,
      isWeekend: weekdayInfo?.isWeekend ?? false,
      isMonday: weekdayInfo?.isMonday ?? false,
      city,
      country,
      isCityTransferDay,
      transferFromCity,
      hotelName: hotel?.name?.trim() || null,
      hotelNeighborhood: hotel
        ? extractHotelNeighborhood(hotel.address, hotel.city || city)
        : null,
    };
  });
}

export function formatDaySchedulesForPrompt(
  schedules: readonly DayScheduleContext[]
): string {
  if (schedules.length === 0) return "";
  const lines = schedules.map((s) => {
    const datePart = s.date
      ? `${s.date} (${s.weekday ?? "dia da semana"})`
      : `Dia ${s.dayNumber}`;
    const cityPart = s.isCityTransferDay && s.transferFromCity
      ? `TROCA DE CIDADE: ${s.transferFromCity} -> ${s.city}`
      : `Cidade: ${s.city}`;
    const hotelPart = s.hotelName
      ? ` | Hotel base: ${s.hotelName}${s.hotelNeighborhood ? ` (bairro: ${s.hotelNeighborhood})` : ""}`
      : "";
    const closureHint = s.isMonday
      ? " | ATENÇÃO SEGUNDA-FEIRA: vários museus e restaurantes fecham às segundas; priorize áreas abertas, parques, mirantes ou locais confirmados abertos."
      : s.isWeekend
        ? " | FIM DE SEMANA: atenção a filas e reservas antecipadas em restaurantes concorridos."
        : "";
    return `- Dia ${s.dayNumber} · ${datePart} · ${cityPart}${hotelPart}${closureHint}`;
  });

  return [
    "CALENDÁRIO REAL, DIAS DA SEMANA, BAIRROS DOS HOTÉIS E TROCAS DE CIDADE:",
    ...lines,
  ].join("\n");
}
