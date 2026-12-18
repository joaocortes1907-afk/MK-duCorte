import {
  parseShopDateTime,
  timeToMinutes,
  minutesToTime,
  toShopDateString,
} from "@/lib/timezone";
import { ACTIVE_OCCUPYING_STATUSES, type AppointmentStatus } from "./types";

export const SLOT_STEP_MIN = 15;
export const MIN_LEAD_TIME_MIN = 30;

export interface TimeInterval {
  startAt: Date;
  endAt: Date;
}

export interface DayScheduleConfig {
  isOpen: boolean;
  openTime: string;
  lunchStart?: string | null;
  lunchEnd?: string | null;
  closeTime: string;
}

export interface OccupyingAppointment extends TimeInterval {
  status: string;
}

/**
 * Standard half-open interval overlap check: startA < endB && endA > startB.
 * Adjacent intervals (endA === startB) do NOT overlap.
 */
export function intervalsOverlap(a: TimeInterval, b: TimeInterval): boolean {
  return a.startAt.getTime() < b.endAt.getTime() && a.endAt.getTime() > b.startAt.getTime();
}

/**
 * Checks whether a candidate interval conflicts with any occupying appointment
 * (CONFIRMED or IN_CHAIR) or any time block.
 */
export function hasScheduleConflict(
  candidate: TimeInterval,
  appointments: ReadonlyArray<OccupyingAppointment>,
  timeBlocks: ReadonlyArray<TimeInterval>
): boolean {
  for (const appt of appointments) {
    if (ACTIVE_OCCUPYING_STATUSES.includes(appt.status as AppointmentStatus)) {
      if (intervalsOverlap(candidate, appt)) {
        return true;
      }
    }
  }
  for (const block of timeBlocks) {
    if (intervalsOverlap(candidate, block)) {
      return true;
    }
  }
  return false;
}

export interface GenerateSlotsInput {
  dateStr: string; // YYYY-MM-DD in America/Araguaina
  durationMin: number;
  schedule: DayScheduleConfig | null;
  appointments: ReadonlyArray<OccupyingAppointment>;
  timeBlocks: ReadonlyArray<TimeInterval>;
  now?: Date;
  isEmergencyClosed?: boolean;
}

export interface AvailableSlot {
  time: string; // "09:00"
  startAt: string; // ISO
  endAt: string; // ISO
}

/**
 * Generates valid 15-minute slots for a given date and total service duration.
 */
export function generateAvailableSlots(input: GenerateSlotsInput): AvailableSlot[] {
  const {
    dateStr,
    durationMin,
    schedule,
    appointments,
    timeBlocks,
    now = new Date(),
    isEmergencyClosed = false,
  } = input;

  if (isEmergencyClosed || !schedule || !schedule.isOpen || durationMin <= 0) {
    return [];
  }

  const openMin = timeToMinutes(schedule.openTime);
  const closeMin = timeToMinutes(schedule.closeTime);
  if (closeMin <= openMin) {
    return [];
  }

  const lunchInterval: TimeInterval | null =
    schedule.lunchStart && schedule.lunchEnd
      ? {
          startAt: parseShopDateTime(dateStr, schedule.lunchStart),
          endAt: parseShopDateTime(dateStr, schedule.lunchEnd),
        }
      : null;

  const todayStr = toShopDateString(now);
  if (dateStr < todayStr) {
    return [];
  }

  const minAllowedStartMs =
    dateStr === todayStr ? now.getTime() + MIN_LEAD_TIME_MIN * 60 * 1000 : -Infinity;

  const slots: AvailableSlot[] = [];

  for (let startMin = openMin; startMin + durationMin <= closeMin; startMin += SLOT_STEP_MIN) {
    const timeLabel = minutesToTime(startMin);
    const startAt = parseShopDateTime(dateStr, timeLabel);
    const endAt = new Date(startAt.getTime() + durationMin * 60 * 1000);

    // Same-day 30-minute lead time rule
    if (startAt.getTime() < minAllowedStartMs) {
      continue;
    }

    const candidate: TimeInterval = { startAt, endAt };

    // Lunch break overlap rule
    if (lunchInterval && intervalsOverlap(candidate, lunchInterval)) {
      continue;
    }

    // Appointments (CONFIRMED | IN_CHAIR) & TimeBlocks overlap rule
    if (hasScheduleConflict(candidate, appointments, timeBlocks)) {
      continue;
    }

    slots.push({
      time: timeLabel,
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
    });
  }

  return slots;
}
