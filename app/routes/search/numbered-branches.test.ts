import { describe, expect, it } from "vitest";

import { type LngLat } from "~/utils/geo";

import { branchMapPins, numberBranchResults } from "./numbered-branches";
import { type BranchSearchResult } from "./search.data.server";

function branch(overrides: Partial<BranchSearchResult>): BranchSearchResult {
    return {
        locationId: "0",
        branch: "Branch",
        capacities: [4],
        address: "",
        roomsAvailable: 1,
        image: "",
        searchUrl: "/shared-learning-room",
        ...overrides,
    };
}

const central = branch({
    locationId: "3939",
    branch: "Central Library",
    lngLat: [-97.7501, 30.2669],
});
const carver = branch({
    locationId: "3947",
    branch: "Carver Branch",
    lngLat: [-97.7183, 30.2685],
});
const pleasantHill = branch({
    locationId: "3959",
    branch: "Pleasant Hill Branch",
    lngLat: [-97.7869, 30.1846],
});
const unmapped = branch({ locationId: "4001", branch: "Bookmobile" });

const serverOrder = [central, unmapped, pleasantHill, carver];
const nearCarver: LngLat = [-97.7186, 30.269];

describe("numberBranchResults", () => {
    it("numbers branches in the server's order before the visitor shares a location", () => {
        const numbered = numberBranchResults(serverOrder);

        expect(numbered.map(result => [result.number, result.branch])).toEqual([
            [1, "Central Library"],
            [2, "Bookmobile"],
            [3, "Pleasant Hill Branch"],
            [4, "Carver Branch"],
        ]);
    });

    it("renumbers branches nearest first once the visitor shares a location", () => {
        const numbered = numberBranchResults(serverOrder, nearCarver);

        expect(numbered.map(result => [result.number, result.branch])).toEqual([
            [1, "Carver Branch"],
            [2, "Central Library"],
            [3, "Pleasant Hill Branch"],
            [4, "Bookmobile"],
        ]);
    });
});

describe("branchMapPins", () => {
    it("labels each pin with its branch's list number, skipping unmapped branches", () => {
        const pins = branchMapPins(numberBranchResults(serverOrder));

        expect(pins).toEqual([
            { lngLat: central.lngLat, label: "1", name: "1. Central Library" },
            { lngLat: pleasantHill.lngLat, label: "3", name: "3. Pleasant Hill Branch" },
            { lngLat: carver.lngLat, label: "4", name: "4. Carver Branch" },
        ]);
    });

    it("renumbers pins to match the list once the visitor shares a location", () => {
        const pins = branchMapPins(numberBranchResults(serverOrder, nearCarver));

        expect(pins).toEqual([
            { lngLat: carver.lngLat, label: "1", name: "1. Carver Branch" },
            { lngLat: central.lngLat, label: "2", name: "2. Central Library" },
            { lngLat: pleasantHill.lngLat, label: "3", name: "3. Pleasant Hill Branch" },
        ]);
    });
});
