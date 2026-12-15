import { Tag } from "@trussworks/react-uswds";
import { Link } from "react-router";

import { site } from "~/lib/site";

import {
    type RoomSearchResult as RoomSearchResultData,
    type SearchFilters,
} from "./search.data.server";

export namespace RoomSearchResult {
    export interface Props {
        filters: SearchFilters;
        priority?: boolean;
        result: RoomSearchResultData;
    }
}

const AMENITIES = [
    ["display", "Display/Screen", "/img/material-icons/desktop_windows.svg"],
    ["hdmi", "HDMI", "/img/material-icons/settings_input_hdmi.svg"],
    ["whiteboard", "Whiteboard", "/img/material-icons/border_color.svg"],
] as const;

export function RoomSearchResult({ filters, priority = false, result }: RoomSearchResult.Props) {
    const availableAmenities = AMENITIES.filter(([amenity]) => result.amenities[amenity]);
    const baseReviewParams = new URLSearchParams();
    baseReviewParams.set("roomId", result.roomId);
    baseReviewParams.set("location", filters.location);
    baseReviewParams.set("date", result.date);
    if (filters.startTime) baseReviewParams.set("startTime", filters.startTime);
    baseReviewParams.set("time", "");
    baseReviewParams.set("duration", filters.duration);
    if (filters.people) baseReviewParams.set("people", filters.people);
    if (filters.display) baseReviewParams.set("display", "on");
    if (filters.hdmi) baseReviewParams.set("hdmi", "on");
    if (filters.whiteboard) baseReviewParams.set("whiteboard", "on");

    return (
        <article className="flex flex-col gap-3 py-4 first:pt-3">
            <header className="flex flex-col gap-3 mobile-lg:flex-row">
                <img
                    className="aspect-4/3 w-full object-cover mobile-lg:w-40 mobile-lg:shrink-0"
                    alt={site.altText.roomPhoto(result.name, result.branch)}
                    decoding="async"
                    fetchPriority={priority ? "high" : "low"}
                    height={120}
                    loading={priority ? "eager" : "lazy"}
                    src={result.image}
                    width={160}
                />
                <div className="min-w-0">
                    <h3 className="font-sans text-sans-md font-bold text-pretty">{result.name}</h3>
                    <p>
                        <span className="font-bold">Capacity:</span> {result.capacity}
                    </p>
                    <p className="text-base-darker">
                        {result.branch}
                        {result.floor === undefined ? null : `, Floor ${result.floor}`}
                    </p>
                    {availableAmenities.length > 0 ? (
                        <ul
                            className="mt-2 flex list-none flex-wrap gap-1 p-0"
                            aria-label={`Amenities in ${result.name}`}
                        >
                            {availableAmenities.map(([amenity, label, icon]) => (
                                <li key={amenity}>
                                    <Tag className="inline-flex! items-center gap-05 bg-base-lighter !py-05 text-ink normal-case">
                                        <img
                                            className="h-2 w-2 shrink-0"
                                            alt=""
                                            height={16}
                                            src={icon}
                                            width={16}
                                            aria-hidden="true"
                                        />
                                        {label}
                                    </Tag>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                </div>
            </header>

            <div>
                <h4 className="sr-only">Available times for {result.name}</h4>
                <ul className="grid list-none grid-cols-2 gap-2 p-0 tablet:grid-cols-4">
                    {result.timeSlots.map(slot => {
                        const reviewParams = new URLSearchParams(baseReviewParams);
                        reviewParams.set("time", slot.start);
                        return (
                            <li key={slot.start}>
                                <Link
                                    className="m-0 inline-flex min-h-12 w-full items-center justify-center bg-transparent px-2 text-center no-underline usa-button usa-button--outline"
                                    prefetch="intent"
                                    to={`/${result.roomKind}/review?${reviewParams}`}
                                    aria-label={`Select ${slot.start} to ${slot.end} for ${result.name}`}
                                >
                                    <span>
                                        <span className="whitespace-nowrap">{slot.start}</span>{" "}
                                        <span className="font-normal whitespace-nowrap opacity-70">
                                            – {slot.end}
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </article>
    );
}
