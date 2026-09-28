import { Suspense, use, useEffect, useState } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { Link } from "react-router";

import { Map as BranchMap } from "~/components/Map";
import { Spinner } from "~/components/Spinner";
import { pluralize } from "~/lib/pluralize";
import { type LngLat } from "~/utils/geo";

import { rankBranchesByDistance, type RankedBranchSearchResult } from "./nearest-branches";
import { RoomSearchResult } from "./RoomSearchResult";
import {
    type BranchSearchResult,
    type RoomSearchResult as RoomSearchResultData,
    type SearchFilters,
    type SuggestedAlternativeDay,
} from "./search.data.server";
import { SearchResult } from "./SearchResult";

export namespace SearchResultsPanel {
    export type DeferredSearchData =
        | {
              mode: "branches";
              searchResults: BranchSearchResult[];
          }
        | {
              mode: "rooms";
              branch: string;
              roomResults: RoomSearchResultData[];
              suggestedAlternativeDays: SuggestedAlternativeDay[];
          };

    export interface Props {
        heading?: string;
        searchData?: DeferredSearchData;
        deferredSearchData?: Promise<DeferredSearchData>;
        mapboxToken: string;
        searchFilters: SearchFilters;
        userLngLat?: LngLat;
    }
}

const RESULT_NOUNS = {
    location: { one: "location", other: "locations" },
    room: { one: "room", other: "rooms" },
};

function formatResultCount(count: number, noun: keyof typeof RESULT_NOUNS): string {
    return `${count} ${pluralize(count, RESULT_NOUNS[noun])} available`;
}

const RESULT_COUNT_CLASS = "font-sans text-sans-xs text-base-darker";

function DeferredLocationCount({
    deferredSearchData,
}: {
    deferredSearchData: Promise<SearchResultsPanel.DeferredSearchData>;
}) {
    const data = use(deferredSearchData);
    return data.mode === "branches"
        ? formatResultCount(data.searchResults.length, "location")
        : null;
}

function SearchResultsList({
    searchResults,
    userLngLat,
}: {
    searchResults: BranchSearchResult[];
    userLngLat?: LngLat;
}) {
    const rankedResults: RankedBranchSearchResult[] = userLngLat
        ? rankBranchesByDistance(searchResults, userLngLat)
        : searchResults;

    return (
        <ul className="flex flex-col gap-[1rem] divide-y divide-base-light overflow-scroll">
            {rankedResults.map((result, index) => (
                <SearchResult
                    address={result.address}
                    branch={result.branch}
                    distanceInMiles={result.distanceInMiles}
                    image={result.image}
                    index={index + 1}
                    key={result.locationId}
                    maxAvailableDuration={result.maxAvailableDuration}
                    roomsAvailable={result.roomsAvailable}
                    searchUrl={result.searchUrl}
                />
            ))}
        </ul>
    );
}

function DeferredSearchResultsList({
    deferredSearchData,
    userLngLat,
}: {
    deferredSearchData: Promise<SearchResultsPanel.DeferredSearchData>;
    userLngLat?: LngLat;
}) {
    const data = use(deferredSearchData);
    return data.mode === "branches" ? (
        <SearchResultsList searchResults={data.searchResults} userLngLat={userLngLat} />
    ) : null;
}

function DeferredBranchMap({
    deferredSearchData,
    mapboxToken,
    userLngLat,
}: {
    deferredSearchData: Promise<SearchResultsPanel.DeferredSearchData>;
    mapboxToken: string;
    userLngLat?: LngLat;
}) {
    const [branchLngLats, setBranchLngLats] = useState<LngLat[]>([]);

    useEffect(() => {
        let isCancelled = false;
        setBranchLngLats([]);

        deferredSearchData
            .then(data => {
                if (!isCancelled && data.mode === "branches") {
                    setBranchLngLats(
                        data.searchResults
                            .map(result => result.lngLat)
                            .filter((lngLat): lngLat is LngLat => Boolean(lngLat)),
                    );
                }
            })
            .catch(() => {
                if (!isCancelled) setBranchLngLats([]);
            });

        return () => {
            isCancelled = true;
        };
    }, [deferredSearchData]);

    return (
        <BranchMap
            className="h-full w-full"
            branchLngLats={branchLngLats}
            token={mapboxToken}
            userLngLat={userLngLat}
        />
    );
}

function SearchResultsListFallback() {
    return (
        <div className="mt-4 flex h-full items-start justify-center" role="status">
            <Spinner className="h-8 w-8" />
            <span className="sr-only">Loading room availability…</span>
        </div>
    );
}

function SearchResultsListError() {
    return (
        <div className="flex h-full items-center justify-center text-center text-secondary-dark">
            Could not load room availability right now.
        </div>
    );
}

function BranchSearchResults({
    deferredSearchData,
    heading,
    mapboxToken,
    searchData,
    userLngLat,
}: {
    deferredSearchData?: Promise<SearchResultsPanel.DeferredSearchData>;
    heading: string;
    mapboxToken: string;
    searchData?: SearchResultsPanel.DeferredSearchData;
    userLngLat?: LngLat;
}) {
    const branchResults = searchData?.mode === "branches" ? searchData.searchResults : [];

    return (
        <div className="flex flex-col gap-[0.5rem] overflow-hidden px-4 pb-4">
            <h4 className="pt-2 font-bold" aria-level={2}>
                {heading}
            </h4>
            {/* The status element outlives each search so screen readers announce the new count. */}
            <p className={RESULT_COUNT_CLASS} role="status">
                {deferredSearchData ? (
                    <Suspense fallback={null}>
                        <ErrorBoundary fallback={null} resetKeys={[deferredSearchData]}>
                            <DeferredLocationCount deferredSearchData={deferredSearchData} />
                        </ErrorBoundary>
                    </Suspense>
                ) : (
                    formatResultCount(branchResults.length, "location")
                )}
            </p>
            <div className="grid h-[45rem] grid-cols-2 gap-[1rem] pt-2">
                {deferredSearchData ? (
                    <>
                        <Suspense fallback={<SearchResultsListFallback />}>
                            <ErrorBoundary
                                fallback={<SearchResultsListError />}
                                resetKeys={[deferredSearchData]}
                            >
                                <DeferredSearchResultsList
                                    deferredSearchData={deferredSearchData}
                                    userLngLat={userLngLat}
                                />
                            </ErrorBoundary>
                        </Suspense>
                        <DeferredBranchMap
                            deferredSearchData={deferredSearchData}
                            mapboxToken={mapboxToken}
                            userLngLat={userLngLat}
                        />
                    </>
                ) : (
                    <>
                        <SearchResultsList searchResults={branchResults} userLngLat={userLngLat} />
                        <BranchMap
                            className="h-full w-full"
                            branchLngLats={branchResults
                                .map(result => result.lngLat)
                                .filter((lngLat): lngLat is LngLat => Boolean(lngLat))}
                            token={mapboxToken}
                            userLngLat={userLngLat}
                        />
                    </>
                )}
            </div>
        </div>
    );
}

function EmptyRoomSearchResults({
    suggestedAlternativeDays,
}: {
    suggestedAlternativeDays: SuggestedAlternativeDay[];
}) {
    return (
        <>
            <div
                className="flex min-h-48 flex-col items-center border-b border-base-light px-4 py-5 text-center tablet:min-h-[15rem]"
                role="status"
            >
                <h3 className="m-0 font-sans text-sans-md font-bold text-base-dark">
                    None Available
                </h3>
                <p className="leading-relaxed mt-3 max-w-[58rem] font-sans text-sans-md text-base-dark">
                    There are no rooms available that match your preference. Please consider a
                    different date, or adjust the filters for alternatives.
                </p>
            </div>

            {suggestedAlternativeDays.length > 0 ? (
                <section className="pt-3 pb-5" aria-labelledby="alternative-days-heading">
                    <h3
                        className="mb-3 font-sans text-sans-md font-bold"
                        id="alternative-days-heading"
                    >
                        Suggested Alternative Days
                    </h3>
                    <ul className="grid list-none grid-cols-1 gap-3 p-0 mobile-lg:grid-cols-2 desktop:grid-cols-4">
                        {suggestedAlternativeDays.map(day => (
                            <li key={day.date}>
                                <Link
                                    className="m-0 inline-flex min-h-12 w-full items-center justify-center bg-transparent px-2 text-center font-sans text-sans-md font-bold no-underline usa-button usa-button--outline"
                                    preventScrollReset
                                    prefetch="intent"
                                    to={day.searchUrl}
                                >
                                    {day.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            ) : null}
        </>
    );
}

function RoomSearchResults({
    branch,
    roomResults,
    searchFilters,
    suggestedAlternativeDays,
}: {
    branch: string;
    roomResults: RoomSearchResultData[];
    searchFilters: SearchFilters;
    suggestedAlternativeDays: SuggestedAlternativeDay[];
}) {
    return (
        <section aria-labelledby="room-results-heading">
            <h2
                className="border-b border-base-light py-3 font-sans text-sans-md font-bold uppercase"
                id="room-results-heading"
            >
                Results for {branch}
            </h2>
            {roomResults.length > 0 ? (
                <>
                    <p className={`pt-2 ${RESULT_COUNT_CLASS}`} role="status">
                        {formatResultCount(roomResults.length, "room")}
                    </p>
                    <ul className="list-none divide-y divide-base-light p-0">
                        {roomResults.map((result, index) => (
                            <li key={result.roomId}>
                                <RoomSearchResult
                                    filters={searchFilters}
                                    priority={index === 0}
                                    result={result}
                                />
                            </li>
                        ))}
                    </ul>
                </>
            ) : (
                <EmptyRoomSearchResults suggestedAlternativeDays={suggestedAlternativeDays} />
            )}
        </section>
    );
}

function DeferredRoomSearchResults({
    deferredSearchData,
    searchFilters,
}: {
    deferredSearchData: Promise<SearchResultsPanel.DeferredSearchData>;
    searchFilters: SearchFilters;
}) {
    const data = use(deferredSearchData);
    return data.mode === "rooms" ? (
        <RoomSearchResults
            branch={data.branch}
            roomResults={data.roomResults}
            searchFilters={searchFilters}
            suggestedAlternativeDays={data.suggestedAlternativeDays}
        />
    ) : null;
}

function SearchResultsFallback() {
    return (
        <div className="mt-4 flex min-h-32 items-start justify-center" role="status">
            <Spinner className="h-8 w-8" />
            <span className="sr-only">Loading room availability…</span>
        </div>
    );
}

function SearchResultsError() {
    return (
        <div
            className="flex min-h-32 items-center justify-center text-center text-secondary-dark"
            role="alert"
        >
            Could not load room availability right now.
        </div>
    );
}

export function SearchResultsPanel({
    deferredSearchData,
    heading = "All Available Locations",
    mapboxToken,
    searchData,
    searchFilters,
    userLngLat,
}: SearchResultsPanel.Props) {
    const isRoomMode = searchFilters.location !== "all" || searchData?.mode === "rooms";

    if (!isRoomMode) {
        return (
            <BranchSearchResults
                deferredSearchData={deferredSearchData}
                heading={heading}
                mapboxToken={mapboxToken}
                searchData={searchData}
                userLngLat={userLngLat}
            />
        );
    }

    const fallbackData: SearchResultsPanel.DeferredSearchData = {
        mode: "rooms",
        branch: searchFilters.location,
        suggestedAlternativeDays: [],
        roomResults: [],
    };

    return (
        <div className="px-4 pb-4">
            {deferredSearchData ? (
                <Suspense fallback={<SearchResultsFallback />}>
                    <ErrorBoundary
                        fallback={<SearchResultsError />}
                        resetKeys={[deferredSearchData]}
                    >
                        <DeferredRoomSearchResults
                            deferredSearchData={deferredSearchData}
                            searchFilters={searchFilters}
                        />
                    </ErrorBoundary>
                </Suspense>
            ) : (
                <RoomSearchResults
                    branch={
                        searchData?.mode === "rooms" ? searchData.branch : searchFilters.location
                    }
                    roomResults={
                        searchData?.mode === "rooms"
                            ? searchData.roomResults
                            : fallbackData.roomResults
                    }
                    suggestedAlternativeDays={
                        searchData?.mode === "rooms"
                            ? searchData.suggestedAlternativeDays
                            : fallbackData.suggestedAlternativeDays
                    }
                    searchFilters={searchFilters}
                />
            )}
        </div>
    );
}
