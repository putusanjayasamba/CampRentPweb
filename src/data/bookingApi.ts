import { BookingItem } from "@/data/adminData";
import { getAuthToken } from "@/data/auth";
import { BookingRecord } from "@/data/customerData";
import { BookingOps, RiwayatItem } from "@/data/staffData";

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

export interface ApiBookingItem {
  equipment_id:
    | string
    | {
        _id: string;
        totalValue?: number;
      };
  name: string;
  qty: number;
  pricePerDay: number;
}

export interface ApiBookingTimeline {
  title: string;
  detail: string;
  done: boolean;
  at?: string;
}

export interface ApiBooking {
  _id: string;
  code: string;
  user_id:
    | string
    | {
        _id: string;
        name: string;
        email?: string;
      };
  items: ApiBookingItem[];
  startDate: string;
  endDate: string;
  location: string;
  totalPrice: number;
  paymentStatus: "Belum bayar" | "Lunas";
  status: "Pending" | "Approved" | "Picked Up" | "Completed" | "Cancelled";
  timeline: ApiBookingTimeline[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiBookingsResponse {
  data: ApiBooking[];
  page: number;
  limit: number;
  total: number;
}

const MONTH_MAP: Record<string, number> = {
  jan: 0, januari: 0, january: 0,
  feb: 1, februari: 1, february: 1,
  mar: 2, maret: 2, march: 2,
  apr: 3, april: 3,
  mei: 4, may: 4,
  jun: 5, juni: 5, june: 5,
  jul: 6, juli: 6, july: 6,
  agu: 7, agt: 7, aug: 7, agustus: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  okt: 9, oct: 9, oktober: 9, october: 9,
  nov: 10, november: 10,
  des: 11, dec: 11, desember: 11, december: 11,
};

const SHORT_MONTHS_ID = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

// Parsing string tanggal fleksibel ("28 Sep 2026" atau "2026-09-28") menjadi UTC midnight Date
export function parseFlexibleDate(input: string): Date | null {
  if (!input || !input.trim()) return null;
  const raw = input.trim();

  // Format ISO YYYY-MM-DD atau ISO datetime
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10) - 1;
    const day = parseInt(isoMatch[3], 10);
    const d = new Date(Date.UTC(year, month, day));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // Format manusia: "28 Sep 2026" atau "28 September 2026"
  const humanMatch = raw.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (humanMatch) {
    const day = parseInt(humanMatch[1], 10);
    const monthKey = humanMatch[2].toLowerCase();
    const year = parseInt(humanMatch[3], 10);
    const month = MONTH_MAP[monthKey];
    if (month !== undefined) {
      const d = new Date(Date.UTC(year, month, day));
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }

  const fallback = new Date(raw);
  if (Number.isNaN(fallback.getTime())) return null;
  return new Date(
    Date.UTC(fallback.getUTCFullYear(), fallback.getUTCMonth(), fallback.getUTCDate())
  );
}

export function toIsoDateString(date: Date): string {
  return date.toISOString().split("T")[0];
}

export function calculateRentalDays(startInput: string, endInput: string): number {
  const s = parseFlexibleDate(startInput);
  const e = parseFlexibleDate(endInput);
  if (!s || !e) return 1;
  const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, diff);
}

export function formatShortDateId(dateInput: string, includeYear = true): string {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return dateInput;
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = SHORT_MONTHS_ID[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  return includeYear ? `${day} ${month} ${year}` : `${day} ${month}`;
}

export function formatPeriodId(
  startInput: string,
  endInput: string,
  includeYear = true
): string {
  const s = new Date(startInput);
  const e = new Date(endInput);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) {
    return `${startInput} – ${endInput}`;
  }

  const sDay = String(s.getUTCDate()).padStart(2, "0");
  const eDay = String(e.getUTCDate()).padStart(2, "0");
  const sMonth = SHORT_MONTHS_ID[s.getUTCMonth()];
  const eMonth = SHORT_MONTHS_ID[e.getUTCMonth()];
  const sYear = s.getUTCFullYear();
  const eYear = e.getUTCFullYear();

  if (sYear === eYear && s.getUTCMonth() === e.getUTCMonth()) {
    if (sDay === eDay) {
      return includeYear ? `${sDay} ${sMonth} ${sYear}` : `${sDay} ${sMonth}`;
    }
    return includeYear
      ? `${sDay}–${eDay} ${sMonth} ${sYear}`
      : `${sDay}–${eDay} ${sMonth}`;
  }

  return includeYear
    ? `${sDay} ${sMonth} ${sYear} – ${eDay} ${eMonth} ${eYear}`
    : `${sDay} ${sMonth} – ${eDay} ${eMonth}`;
}

function summarizeBookingItems(items: ApiBookingItem[]): string {
  if (!items || items.length === 0) return "-";
  return items
    .map((it) => (it.qty > 1 ? `${it.name} ×${it.qty}` : it.name))
    .join(", ");
}

export function mapApiBookingToCustomerRecord(b: ApiBooking): BookingRecord {
  const itemSummary = summarizeBookingItems(b.items);
  return {
    _id: b._id,
    code: b.code,
    items: itemSummary,
    shortItems: itemSummary,
    detailItems: itemSummary,
    period: formatPeriodId(b.startDate, b.endDate, true),
    startDate: formatShortDateId(b.startDate, true),
    endDate: formatShortDateId(b.endDate, true),
    location: b.location || "Kantor CampRent, Denpasar",
    total: b.totalPrice,
    paymentStatus: b.paymentStatus,
    status: b.status,
    timeline:
      b.timeline && b.timeline.length > 0
        ? b.timeline
        : [
            {
              title: "Booking dibuat",
              detail: "Menunggu konfirmasi admin",
              done: true,
            },
          ],
    createdAt: b.createdAt,
  };
}

export function mapApiBookingToAdminItem(b: ApiBooking): BookingItem {
  const customerName =
    typeof b.user_id === "object" && b.user_id !== null
      ? b.user_id.name
      : "Customer";

  return {
    _id: b._id,
    kode: b.code,
    customer: customerName,
    alat: summarizeBookingItems(b.items),
    periode: formatPeriodId(b.startDate, b.endDate, false),
    total: b.totalPrice,
    pembayaran: b.paymentStatus || "Belum bayar",
    status: b.status,
    location: b.location,
    timeline: b.timeline,
    createdAt: b.createdAt,
  };
}

export interface ApiInspection {
  _id: string;
  booking_id:
    | string
    | {
        _id: string;
        code: string;
        items: ApiBookingItem[];
        totalPrice: number;
        user_id?:
          | string
          | {
              _id: string;
              name: string;
              email?: string;
            };
      };
  inspected_by:
    | string
    | {
        _id: string;
        name: string;
        email?: string;
      };
  condition: "Baik" | "Rusak Ringan" | "Rusak Berat" | "Hilang";
  lateHours: number;
  fine: number;
  notes?: string;
  inspectedAt: string;
}

export function mapApiBookingToStaffOps(b: ApiBooking): BookingOps {
  const customerName =
    typeof b.user_id === "object" && b.user_id !== null
      ? b.user_id.name
      : "Customer";

  const estimasiNilai = (b.items || []).reduce((acc, it) => {
    const val =
      typeof it.equipment_id === "object" && it.equipment_id !== null
        ? Number(it.equipment_id.totalValue || 0)
        : 0;
    return acc + val * it.qty;
  }, 0);

  let jadwal = formatPeriodId(b.startDate, b.endDate, false);
  if (b.status === "Approved") {
    jadwal = `Ambil ${formatShortDateId(b.startDate, false)}`;
  } else if (b.status === "Picked Up") {
    jadwal = `Kembali ${formatShortDateId(b.endDate, false)}`;
  } else if (b.status === "Completed") {
    jadwal = `Selesai ${formatShortDateId(b.endDate, false)}`;
  }

  return {
    _id: b._id,
    kode: b.code,
    customer: customerName,
    alat: summarizeBookingItems(b.items),
    jadwal,
    status: b.status === "Approved" || b.status === "Picked Up" || b.status === "Completed"
      ? b.status
      : "Approved",
    estimasiNilai,
    totalSewa: b.totalPrice,
  };
}

export function mapApiInspectionToRiwayat(insp: ApiInspection): RiwayatItem {
  const bookingObj =
    typeof insp.booking_id === "object" && insp.booking_id !== null
      ? insp.booking_id
      : null;
  const customerName =
    bookingObj && typeof bookingObj.user_id === "object" && bookingObj.user_id !== null
      ? bookingObj.user_id.name
      : "Customer";
  const inspectorName =
    typeof insp.inspected_by === "object" && insp.inspected_by !== null
      ? insp.inspected_by.name
      : "Staff";

  const d = new Date(insp.inspectedAt);
  const datePart = Number.isNaN(d.getTime())
    ? insp.inspectedAt
    : `${String(d.getDate()).padStart(2, "0")} ${SHORT_MONTHS_ID[d.getMonth()]}, ${String(
        d.getHours()
      ).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

  return {
    _id: insp._id,
    kode: bookingObj?.code || "-",
    alat: bookingObj ? summarizeBookingItems(bookingObj.items) : "-",
    customer: customerName,
    kondisi: insp.condition,
    denda: insp.fine || 0,
    diperiksa: inspectorName,
    tanggal: datePart,
    lateHours: insp.lateHours,
    notes: insp.notes,
  };
}

export async function authFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });
}
