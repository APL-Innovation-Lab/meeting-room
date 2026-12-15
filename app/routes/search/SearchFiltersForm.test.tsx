import { renderToStaticMarkup } from "react-dom/server";
import { createRoutesStub } from "react-router";
import { describe, expect, it } from "vitest";

import { SearchFiltersForm } from "./SearchFiltersForm";

const searchFilters = {
    location: "all",
    date: "2026-07-15",
    duration: "60",
    people: "",
    display: false,
    hdmi: false,
    whiteboard: false,
};

const currentLocationLink = <button type="button">Use My Location for Distance</button>;

const linkBetweenLocationLabelAndSelect =
    />Location<\/label><button type="button">Use My Location for Distance<\/button><\/div><select[^>]*id="location"/;

function renderForm(props: Partial<SearchFiltersForm.Props>) {
    const SearchRoute = createRoutesStub([
        {
            path: "/meeting-room",
            Component: () => (
                <SearchFiltersForm
                    currentDate="2026-07-15"
                    currentLocationLink={currentLocationLink}
                    locationOptions={[]}
                    searchFilters={searchFilters}
                    {...props}
                />
            ),
        },
    ]);
    return renderToStaticMarkup(<SearchRoute initialEntries={["/meeting-room"]} />);
}

describe("SearchFiltersForm", () => {
    it("puts the current-location link opposite the Location label when searching all locations", () => {
        expect(renderForm({})).toMatch(linkBetweenLocationLabelAndSelect);
    });

    it("keeps the link in place while the location options load", () => {
        expect(renderForm({ isInitialLoading: true })).toMatch(linkBetweenLocationLabelAndSelect);
    });

    it("hides the link once a single location is searched, where distance cannot reorder anything", () => {
        const markup = renderForm({
            searchFilters: { ...searchFilters, location: "Central Library" },
        });

        expect(markup).toContain(">Location</label>");
        expect(markup).not.toContain("Use My Location for Distance");
    });
});
