import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CurrentLocationLink } from "./CurrentLocationLink";
import { type CurrentLocationControls } from "./useCurrentLocation";

const centralAustin: CurrentLocationControls["location"] = { lngLat: [-97.7431, 30.2672] };

function renderLink(controls: Partial<CurrentLocationControls>) {
    return renderToStaticMarkup(
        <CurrentLocationLink
            isLocating={false}
            locateFromBrowser={() => Promise.resolve("located")}
            locateFromPostcode={() => Promise.resolve("located")}
            {...controls}
        />,
    );
}

describe("CurrentLocationLink", () => {
    it("offers the visitor's location for distance before one is shared", () => {
        expect(renderLink({})).toContain("Use My Location for Distance");
    });

    it("names the ZIP code distances are measured from once a location is shared", () => {
        const markup = renderLink({ location: { ...centralAustin, postcode: "78701" } });

        expect(markup).toContain("Distance From: 78701");
    });

    it("falls back to My Location when the shared position has no ZIP code", () => {
        expect(renderLink({ location: centralAustin })).toContain("Distance From: My Location");
    });

    it("disables the link while the location is being looked up", () => {
        expect(renderLink({ isLocating: true })).toMatch(
            /<button[^>]*disabled=""[^>]*>.*Locating…<\/button>/,
        );
    });

    it("server-renders no form of its own, since it sits inside the search filters form", () => {
        expect(renderLink({ location: { ...centralAustin, postcode: "78701" } })).not.toContain(
            "<form",
        );
    });
});
