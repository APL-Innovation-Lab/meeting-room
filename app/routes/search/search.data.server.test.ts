import { describe, expect, it } from "vitest";

import type {
    LibraryRoom,
    LiveSharedLearningRoomBranch,
} from "~/lib/apl-client/apl-live-client.server";

import {
    createLocationOptions,
    createRoomSearchResults,
    createSearchFilters,
    createSearchParams,
    createSearchResults,
    listStartTimesAcrossLocations,
    type SearchFilters,
} from "./search.data.server";

const filters: SearchFilters = {
    location: "all",
    date: "2026-07-15",
    startTime: "",
    duration: "120",
    people: "4",
    display: true,
    hdmi: false,
    whiteboard: true,
};

const branch: LiveSharedLearningRoomBranch = {
    locationId: "3939",
    branch: "Central Library",
    capacities: [4, 8, 10],
    roomsAvailable: 3,
};

const libraryRoom: LibraryRoom = {
    branch: {
        name: "Central Library",
        floor: 6,
        address: "",
        image: "/library/slr-618.jpg",
    },
    info: {
        id: "618",
        name: "Shared Learning - 618",
        type: "shared-learning-room",
        capacity: 8,
        amenities: { display: true, hdmi: true, whiteboard: false },
        availableTimes: ["9:00 AM", "9:15 AM"],
        availableDurations: [15, 30, 45, 60, 120],
        date: "2026-07-15",
    },
};

describe("search result contracts", () => {
    it("builds internal branch links that preserve every active filter", () => {
        const [result] = createSearchResults(
            [branch],
            [
                {
                    branch: "Central Library",
                    address: "710 W Cesar Chavez St, Austin, TX 78701",
                    image: "/library/central.jpg",
                    path: "/central-library",
                },
            ],
            [],
            "shared-learning-room",
            filters,
        );

        expect(result.searchUrl).toBe(
            "/shared-learning-room?location=Central+Library&date=2026-07-15&duration=120&people=4&display=on&whiteboard=on",
        );
    });

    it("matches the coordinate feed's own spelling of a branch name", () => {
        const [result] = createSearchResults(
            [branch],
            [],
            [{ branch: "Austin Central Library (Faulk Building)", lngLat: [-97.7501, 30.2669] }],
            "shared-learning-room",
            filters,
        );

        expect(result.lngLat).toEqual([-97.7501, 30.2669]);
    });

    it("normalizes room details and falls back to the selected branch metadata", () => {
        const [branchResult] = createSearchResults(
            [branch],
            [
                {
                    branch: "Central Library",
                    address: "710 W Cesar Chavez St, Austin, TX 78701",
                    image: "/library/central.jpg",
                    path: "/central-library",
                },
            ],
            [],
            "shared-learning-room",
            filters,
        );

        expect(createRoomSearchResults([libraryRoom], branchResult, 60)).toEqual([
            {
                roomId: "618",
                roomKind: "shared-learning-room",
                name: "Shared Learning - 618",
                branch: "Central Library",
                floor: 6,
                capacity: 8,
                address: "710 W Cesar Chavez St, Austin, TX 78701",
                image: "https://library.austintexas.gov/library/slr-618.jpg",
                amenities: { display: true, hdmi: true, whiteboard: false },
                timeSlots: [
                    { start: "9:00 AM", end: "10:00 AM" },
                    { start: "9:15 AM", end: "10:15 AM" },
                ],
                date: "2026-07-15",
            },
        ]);
    });
});

describe("createSearchFilters", () => {
    it.each(["0", "-3", "abc", ""])("drops a people count below one (%j)", people => {
        const searchParams = new URLSearchParams({ people });
        expect(createSearchFilters(searchParams, "2026-07-15").people).toBe("");
    });

    it("keeps a people count of one or more", () => {
        const searchParams = new URLSearchParams({ people: "1" });
        expect(createSearchFilters(searchParams, "2026-07-15").people).toBe("1");
    });

    it.each([
        ["4:15 PM", "4:15 PM"],
        ["16:15", "4:15 PM"],
        ["12:00 am", "12:00 AM"],
    ])("reads start time %j as the slot label %j", (startTime, expected) => {
        const searchParams = new URLSearchParams({ startTime });
        expect(createSearchFilters(searchParams, "2026-07-15").startTime).toBe(expected);
    });

    it.each(["", "4:10 PM", "25:00", "soon"])("treats start time %j as any start", startTime => {
        const searchParams = new URLSearchParams({ startTime });
        expect(createSearchFilters(searchParams, "2026-07-15").startTime).toBe("");
    });

    it("round-trips a start time through the search URL", () => {
        const searchParams = createSearchParams({ ...filters, startTime: "4:15 PM" });
        expect(createSearchFilters(searchParams, "2026-07-15").startTime).toBe("4:15 PM");
    });
});

describe("start time options", () => {
    const startMinutesByLocation = { "194": [540, 555, 720], "3939": [555, 1185] };

    it("lists a location's starts as chronological slot labels", () => {
        const [option] = createLocationOptions(
            createSearchResults(
                [{ ...branch, locationId: "194" }],
                [],
                [],
                "shared-learning-room",
                filters,
            ),
            startMinutesByLocation,
        );
        expect(option.startTimes).toEqual(["9:00 AM", "9:15 AM", "12:00 PM"]);
    });

    it("merges every location's starts in time order, not label order", () => {
        expect(listStartTimesAcrossLocations(startMinutesByLocation)).toEqual([
            "9:00 AM",
            "9:15 AM",
            "12:00 PM",
            "7:45 PM",
        ]);
    });
});
