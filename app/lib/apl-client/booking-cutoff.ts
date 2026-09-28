import { type Room } from "~/lib/room";

/**
 * How far ahead of now a booking has to start. Shared learning rooms can't be booked less than two
 * hours out (the live APL request form enforces the same rule); meeting rooms only can't start in
 * the past.
 */
const LEAD_MINUTES: Record<Room.Kind, number> = {
    "shared-learning-room": 120,
    "meeting-room": 0,
};

const austinWallClockFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
});

function toAustinWallClock(instant: Date): { dateIso: string; minutes: number } {
    const parts = Object.fromEntries(
        austinWallClockFormatter.formatToParts(instant).map(part => [part.type, part.value]),
    );
    return {
        dateIso: `${parts.year}-${parts.month}-${parts.day}`,
        minutes: Number(parts.hour) * 60 + Number(parts.minute),
    };
}

/**
 * The earliest slot start still bookable on `dateIso`, in minutes since Austin midnight — the same
 * wall clock the slot grid uses. A day before the cutoff has no bookable start (`Infinity`); a day
 * after it is bookable from its first slot (`0`).
 */
export function earliestBookableMinute(roomKind: Room.Kind, dateIso: string, now: Date): number {
    const cutoff = toAustinWallClock(new Date(now.getTime() + LEAD_MINUTES[roomKind] * 60_000));
    if (dateIso < cutoff.dateIso) return Number.POSITIVE_INFINITY;
    if (dateIso > cutoff.dateIso) return 0;
    return cutoff.minutes;
}
