import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Back the scraper's getRepos() with an isolated in-memory database for the whole file. The hoisted
// holder is filled in beforeAll (vi.mock factories are hoisted above imports, so they can't close
// over a normal top-level let).
const hoisted = vi.hoisted(() => ({ repos: undefined as unknown }));

vi.mock("./db/client.server", async importOriginal => {
    const actual = await importOriginal<typeof import("./db/client.server")>();
    return { ...actual, getRepos: async () => hoisted.repos };
});

import { apl } from "./apl-live-client.server";
import { createDatabase, Repos } from "./db/client.server";

// --- Canned upstream responses ------------------------------------------------------------------

const ROOM_STATES = [
    { room_id: "100", location_id: "194", published: "1" },
    { room_id: "101", location_id: "194", published: "0" },
];

const ROOM_MARKUP = [
    {
        rooms_markup:
            '<div class="room-option option-100"><strong>Study Room A</strong><ul>' +
            "<li>Capacity: 4</li><li>Floor: 1</li><li>Whiteboard: Yes</li>" +
            "<li>AirPlay: No</li><li>HDMI connection: Yes</li></ul></div>",
    },
    {
        rooms_markup:
            '<div class="room-option option-101"><strong>Study Room B</strong><ul>' +
            "<li>Capacity: 8</li></ul></div>",
    },
];

const SLR_REQUEST_HTML =
    '<select id="edit-location"><option value="">- Select -</option>' +
    '<option value="194">Carver Branch (Capacities: 4, 8)</option></select>';

const MEETING_REQUEST_HTML =
    '<select id="edit-location"><option value="">- Select -</option>' +
    '<option value="194">Carver Branch (Capacity: 20)</option></select>' +
    '<select id="edit-meeting-room"><option value="">- Select -</option>' +
    '<option value="781">Carver Branch Reading Room - Capacity: 20</option></select>';

// The live picker pair: the room picker lists AHC's Holt Gallery, the location picker omits AHC.
const MEETING_REQUEST_WITH_UNLISTED_AHC_HTML = MEETING_REQUEST_HTML.replace(
    '<option value="781">',
    '<option value="780">AHC Holt Gallery - Capacity: 62</option><option value="781">',
);

const json = (data: unknown) =>
    new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } });
const htmlResponse = (body: string) => new Response(body, { status: 200 });

const fetchMock = vi.fn(async (input: unknown) => {
    const url = String(input);
    if (url.includes("slr_room_states.json")) return json(ROOM_STATES);
    if (url.includes("html_slrs2025.json")) return json(ROOM_MARKUP);
    if (url.includes("/slr/request")) return htmlResponse(SLR_REQUEST_HTML);
    if (url.includes("slr_dates2.json")) return json([]); // no upstream reservations
    if (url.includes("/meeting-rooms/request")) return htmlResponse(MEETING_REQUEST_HTML);
    if (url.includes("/admin/special-dates.json")) return json([]);
    if (url.includes("mr_dates2.json")) return json([]);
    throw new Error(`unexpected fetch in test: ${url}`);
});

/** The canned upstream, except the special-dates feed answers with `respond()`. */
const withSpecialDatesFeed = (respond: () => Response) => async (input: unknown) =>
    String(input).includes("/admin/special-dates.json") ? respond() : fetchMock(input);

// What the real special-dates feed returns to server requests: an Incapsula WAF block page.
const WAF_BLOCK_PAGE = "<html>Request unsuccessful. Incapsula incident ID: 0</html>";

/** The canned upstream, except each page whose URL contains a key answers with that HTML. */
const withRequestPages = (pages: Record<string, string>) => async (input: unknown) => {
    const page = Object.entries(pages).find(([path]) => String(input).includes(path));
    return page ? htmlResponse(page[1]) : fetchMock(input);
};

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

beforeAll(async () => {
    hoisted.repos = new Repos(await createDatabase(":memory:"));
});

beforeEach(async () => {
    // The canned searches target Monday 2026-06-22; pin "now" to the week before so the booking
    // cutoff doesn't treat that day as past.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockClear();
    await apl.clearCache(); // reset the scraped read-model between tests
    fetchMock.mockClear();
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe("apl scraper → normalized tables (slice 2)", () => {
    it("derives SLR branches from PUBLISHED rooms, with names from the request page", async () => {
        const result = await apl.getSharedLearningRoomBranches();
        expect(result.error).toBeUndefined();
        // Only room 100 is published (capacity 4); room 101 is unpublished and excluded.
        expect(result.data).toEqual([
            { locationId: "194", branch: "Carver Branch", capacities: [4], roomsAvailable: 1 },
        ]);
    });

    it("serves a second call from the tables without re-fetching (read-through cache)", async () => {
        await apl.getSharedLearningRoomBranches();
        const callsAfterFirst = fetchMock.mock.calls.length;
        expect(callsAfterFirst).toBeGreaterThan(0);

        await apl.getSharedLearningRoomBranches();
        expect(fetchMock.mock.calls.length).toBe(callsAfterFirst); // no new upstream requests
    });

    it("clearCache forces the next call to re-scrape", async () => {
        await apl.getSharedLearningRoomBranches();
        const before = fetchMock.mock.calls.length;
        await apl.clearCache();
        await apl.getSharedLearningRoomBranches();
        expect(fetchMock.mock.calls.length).toBeGreaterThan(before);
    });

    it("getRooms reconstructs LibraryRooms (published only) with derived availability", async () => {
        // 2026-06-22 is a Monday; Carver (194) opens 9:00–15:00.
        const result = await apl.getRooms({ date: new Date("2026-06-22"), duration: 120 });
        expect(result.error).toBeUndefined();
        expect(result.data).toHaveLength(1);

        const room = result.data![0];
        expect(room.info.id).toBe("100");
        expect(room.branch.name).toBe("George Washington Carver Branch");
        expect(room.info.capacity).toBe(4);
        expect(room.info.amenities).toEqual({ whiteboard: true, display: true, hdmi: true });
        expect(room.info.availableTimes.length).toBeGreaterThan(0);
        expect(room.info.availableTimes[0]).toBe("9:00 AM");
        expect(room.info.availableTimes.at(-1)).toBe("1:00 PM");
    });

    it("counts any screen hookup as a display, but only an HDMI hookup as HDMI", async () => {
        const usbcOnlyMarkup =
            '<div class="room-option option-100"><strong>Study Room A</strong><ul>' +
            "<li>AirPlay: No</li><li>HDMI connection: No</li><li>USB-C: Yes</li></ul></div>";
        vi.stubGlobal("fetch", async (input: unknown) =>
            String(input).includes("html_slrs2025.json")
                ? json([{ rooms_markup: usbcOnlyMarkup }])
                : fetchMock(input),
        );

        const result = await apl.getRooms({ date: new Date("2026-06-22") });
        expect(result.data?.[0].info.amenities).toEqual({
            whiteboard: false,
            display: true,
            hdmi: false,
        });
    });

    it("getMeetingRooms returns room-level details with duration-qualified start times", async () => {
        const result = await apl.getMeetingRooms({
            location: "Carver Branch",
            date: new Date("2026-06-22"),
            duration: 120,
        });

        expect(result.error).toBeUndefined();
        expect(result.data).toHaveLength(1);
        expect(result.data![0]).toMatchObject({
            branch: {
                name: "Carver Branch",
                floor: undefined,
                image: "/library/acbslr-103.jpg",
            },
            info: {
                id: "781",
                name: "Carver Branch Reading Room",
                type: "meeting-room",
                capacity: 20,
                amenities: {},
                availableTimes: expect.any(Array),
            },
        });
        expect(result.data![0].info.availableTimes[0]).toBe("9:00 AM");
        expect(result.data![0].info.availableTimes.at(-1)).toBe("6:00 PM");
    });

    it("does not reject meeting rooms when scraped amenity metadata is unknown", async () => {
        const options = {
            date: new Date("2026-06-22"),
            duration: 120,
            amenities: { hdmi: true },
        };

        const roomResult = await apl.getMeetingRooms({
            ...options,
            location: "Carver Branch",
        });
        const branchResult = await apl.getMeetingRoomAvailabilityByLocation(options);

        expect(roomResult.error).toBeUndefined();
        expect(roomResult.data).toHaveLength(1);
        expect(branchResult.error).toBeUndefined();
        expect(branchResult.data).toHaveProperty("194");
    });

    it("keeps searching meeting rooms when the special-dates feed is blocked", async () => {
        vi.stubGlobal(
            "fetch",
            withSpecialDatesFeed(() => new Response(WAF_BLOCK_PAGE, { status: 403 })),
        );
        const options = { date: new Date("2026-06-22"), duration: 120 };

        const roomResult = await apl.getMeetingRooms({ ...options, location: "Carver Branch" });
        const branchResult = await apl.getMeetingRoomAvailabilityByLocation(options);

        expect(roomResult.error).toBeUndefined();
        expect(roomResult.data).toHaveLength(1);
        expect(branchResult.error).toBeUndefined();
        expect(branchResult.data).toHaveProperty("194");
    });

    it("keeps honoring the last synced closures while the special-dates feed is blocked", async () => {
        const closedMonday = {
            location: "Carver Branch",
            date: new Date("2026-06-22"),
            duration: 120,
        };
        vi.stubGlobal(
            "fetch",
            withSpecialDatesFeed(() => json([{ field_special_date: "2026-06-22" }])),
        );
        expect((await apl.getMeetingRooms(closedMonday)).data).toEqual([]);

        vi.setSystemTime(Date.now() + ONE_DAY_MS); // well past the sync TTL
        vi.stubGlobal(
            "fetch",
            withSpecialDatesFeed(() => new Response(WAF_BLOCK_PAGE, { status: 403 })),
        );

        const result = await apl.getMeetingRooms(closedMonday);
        expect(result.error).toBeUndefined();
        expect(result.data).toEqual([]);
    });

    it("assigns a room the location picker leaves out to its known location", async () => {
        vi.stubGlobal(
            "fetch",
            withRequestPages({ "/meeting-rooms/request": MEETING_REQUEST_WITH_UNLISTED_AHC_HTML }),
        );

        const result = await apl.getMeetingRoomBranches();
        expect(result.error).toBeUndefined();
        expect(result.data).toContainEqual({
            locationId: "183",
            branch: "Austin History Center",
            capacities: [62],
            roomsAvailable: 1,
        });
    });

    it("keeps the SLR scrape's name for a fallback meeting-room location", async () => {
        vi.stubGlobal(
            "fetch",
            withRequestPages({
                "/slr/request":
                    '<select id="edit-location">' +
                    '<option value="183">Austin History Center (Faulk Building)</option></select>',
                "/meeting-rooms/request": MEETING_REQUEST_WITH_UNLISTED_AHC_HTML,
            }),
        );

        await apl.getSharedLearningRoomBranches();
        const result = await apl.getMeetingRoomBranches();
        expect(result.data?.find(branch => branch.locationId === "183")?.branch).toBe(
            "Austin History Center (Faulk Building)",
        );
    });

    it("seeds the static location→path mapping into branches", async () => {
        const result = await apl.getLocationPathMapping();
        expect(result.error).toBeUndefined();
        expect(result.data!["194"]).toBe("/carver-branch");
        expect(result.data!["3939"]).toBe("/central-library");
    });
});
