export interface StoredBookingRef {
  bookingCode: string;
  phone: string;
  createdAt: string;
}

const STORAGE_KEY = "mk_ducorte_bookings_v1";

export function loadStoredBookings(): StoredBookingRef[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredBookingRef =>
        typeof item?.bookingCode === "string" && typeof item?.phone === "string"
    );
  } catch {
    return [];
  }
}

export function saveStoredBooking(ref: { bookingCode: string; phone: string }): void {
  if (typeof window === "undefined") return;
  const current = loadStoredBookings();
  const code = ref.bookingCode.toUpperCase();
  const filtered = current.filter((item) => item.bookingCode.toUpperCase() !== code);
  const next: StoredBookingRef[] = [
    { bookingCode: code, phone: ref.phone, createdAt: new Date().toISOString() },
    ...filtered,
  ].slice(0, 25);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
}

export function clearStoredBookings(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
