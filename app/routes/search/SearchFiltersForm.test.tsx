import { renderToStaticMarkup } from "react-dom/server";
import { createRoutesStub } from "react-router";
import { describe, expect, it } from "vitest";

import type { LocationOption, SearchFilters } from "./search.data.server";

import { SearchFiltersForm } from "./SearchFiltersForm";

const searchFilters: SearchFilters = {
    location: "all",
    date: "2026-07-15",
    startTime: "",
    duration: "120",
    people: "",
    display: false,
    hdmi: false,
    whiteboard: false,
};

const locationOptions: LocationOption[] = [
    {
        locationId: "194",
        value: "Carver Branch",
        label: "Carver Branch",
        startTimes: ["9:00 AM", "9:15 AM"],
    },
];

function renderStartTimeSelect(filters: SearchFilters): string {
    const Stub = createRoutesStub([
        {
            path: "/",
            Component: () => (
                <SearchFiltersForm
                    anyLocationStartTimes={["9:00 AM", "9:15 AM", "12:00 PM"]}
                    currentDate="2026-07-15"
                    locationOptions={locationOptions}
                    searchFilters={filters}
                />
            ),
        },
    ]);
    const markup = renderToStaticMarkup(<Stub />);
    return markup.match(/<select[^>]*id="startTime".*?<\/select>/s)?.[0] ?? "";
}

describe("SearchFiltersForm start time", () => {
    it("defaults to Any and offers every location's starts across all locations", () => {
        const select = renderStartTimeSelect(searchFilters);

        expect(select).toMatch(/<option value="" selected="">Any<\/option>/);
        expect(select).toContain(">12:00 PM</option>");
    });

    it("offers only the selected library's starts and keeps the searched one", () => {
        const select = renderStartTimeSelect({
            ...searchFilters,
            location: "Carver Branch",
            startTime: "9:15 AM",
        });

        expect(select).toContain('<option value="9:15 AM" selected="">9:15 AM</option>');
        expect(select).not.toContain("12:00 PM");
    });
});
