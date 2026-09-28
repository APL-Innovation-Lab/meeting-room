import { describe, expect, it } from "vitest";

import { earliestBookableMinute } from "./booking-cutoff";

describe("earliestBookableMinute", () => {
    // Thu 2026-10-01 2:07 PM in Austin (CDT, UTC-5).
    const thursdayAfternoon = new Date("2026-10-01T19:07:00Z");

    it("cuts meeting-room starts off at the current Austin wall-clock time", () => {
        expect(earliestBookableMinute("meeting-room", "2026-10-01", thursdayAfternoon)).toBe(
            14 * 60 + 7,
        );
    });

    it("holds shared learning rooms to a two-hour lead", () => {
        expect(
            earliestBookableMinute("shared-learning-room", "2026-10-01", thursdayAfternoon),
        ).toBe(16 * 60 + 7);
    });

    it("closes every earlier day and opens every later day in full", () => {
        expect(earliestBookableMinute("meeting-room", "2026-09-30", thursdayAfternoon)).toBe(
            Number.POSITIVE_INFINITY,
        );
        expect(earliestBookableMinute("meeting-room", "2026-10-02", thursdayAfternoon)).toBe(0);
    });

    it("rolls a late-evening shared-learning cutoff into the next day", () => {
        // Sun 2026-09-27 10:15 PM in Austin; two hours later is Mon 12:15 AM.
        const sundayNight = new Date("2026-09-28T03:15:00Z");
        expect(earliestBookableMinute("shared-learning-room", "2026-09-27", sundayNight)).toBe(
            Number.POSITIVE_INFINITY,
        );
        expect(earliestBookableMinute("shared-learning-room", "2026-09-28", sundayNight)).toBe(15);
    });

    it("follows Austin's standard-time offset in winter", () => {
        // 15:00 UTC is 9:00 AM CST (UTC-6).
        expect(
            earliestBookableMinute("meeting-room", "2026-12-01", new Date("2026-12-01T15:00:00Z")),
        ).toBe(9 * 60);
    });
});
