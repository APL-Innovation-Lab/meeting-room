import { type Map as BranchMap } from "~/components/Map";
import { type LngLat } from "~/utils/geo";

import { rankBranchesByDistance, type RankedBranchSearchResult } from "./nearest-branches";
import { type BranchSearchResult } from "./search.data.server";

export type NumberedBranchSearchResult = RankedBranchSearchResult & {
    /** The 1-based position shown in the results list and on the branch's map pin. */
    number: number;
};

/**
 * Numbers branch results in the order the visitor sees them: nearest first once their location
 * is known, otherwise the server's order. The list and the map both read these numbers, so a pin
 * always carries the same number as its list entry.
 */
export function numberBranchResults(
    searchResults: BranchSearchResult[],
    userLngLat?: LngLat,
): NumberedBranchSearchResult[] {
    const orderedResults: RankedBranchSearchResult[] = userLngLat
        ? rankBranchesByDistance(searchResults, userLngLat)
        : searchResults;

    return orderedResults.map((result, index) => ({ ...result, number: index + 1 }));
}

/** Branches without coordinates keep their list number but get no pin. */
export function branchMapPins(numberedResults: NumberedBranchSearchResult[]): BranchMap.Pin[] {
    return numberedResults.flatMap(result =>
        result.lngLat
            ? [
                  {
                      lngLat: result.lngLat,
                      label: String(result.number),
                      name: `${result.number}. ${result.branch}`,
                  },
              ]
            : [],
    );
}
