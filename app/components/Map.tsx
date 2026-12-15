import clsx from "clsx";
import * as mapbox from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useEffect, useRef } from "react";

const CENTER: mapbox.LngLatLike = { lng: -97.74562898838249, lat: 30.311251794566203 };
const DEFAULT_STYLE = "mapbox://styles/mapbox/streets-v12";
const USER_MARKER_COLOR = "#d83933";
const PIN_CLASS_NAME =
    "flex h-4 w-4 cursor-pointer items-center justify-center rounded-pill border-2px border-white bg-[#006288] font-sans text-sans-3xs font-bold text-white shadow-2";
// The pin's radius, so its popup opens beside the pin instead of covering the number.
const PIN_POPUP_OFFSET = 16;
// Where markers overlap, numbered pins stack above the visitor's marker and earlier pins above
// later ones, so the top of the list stays readable; popups sit above every pin. The map
// container is isolated so none of these z-indexes escape it.
const POPUP_CLASS_NAME = "z-top";

export namespace Map {
    export interface Pin {
        lngLat: mapbox.LngLatLike;
        /** Short text drawn on the pin, e.g. "3". */
        label: string;
        /** Accessible name, tooltip, and popup text, e.g. "3. Ruiz Branch". */
        name: string;
    }

    export interface Props {
        token: string;
        pins: Pin[];
        userLngLat?: mapbox.LngLatLike;
        className?: string;
    }
}

function createPinElement(pin: Map.Pin, stackOrder: number): HTMLElement {
    const element = document.createElement("div");
    element.className = PIN_CLASS_NAME;
    element.style.zIndex = String(stackOrder);
    element.textContent = pin.label;
    element.title = pin.name;
    element.setAttribute("aria-label", pin.name);
    return element;
}

function createPinMarker(pin: Map.Pin, stackOrder: number): mapbox.Marker {
    const popup = new mapbox.Popup({
        className: POPUP_CLASS_NAME,
        offset: PIN_POPUP_OFFSET,
    }).setText(pin.name);

    return new mapbox.Marker({ element: createPinElement(pin, stackOrder) })
        .setLngLat(pin.lngLat)
        .setPopup(popup);
}

export function Map({ token: accessToken, pins, userLngLat, className }: Map.Props) {
    const container = useRef<HTMLDivElement>(null);
    const mapRef = useRef<mapbox.Map | null>(null);
    const markersRef = useRef<mapbox.Marker[]>([]);

    useEffect(() => {
        if (mapRef.current) return;

        const map = new mapbox.Map({
            accessToken,
            container: container.current!,
            style: DEFAULT_STYLE,
            center: CENTER,
            zoom: 9.75,
            dragPan: true,
            scrollZoom: true,
            attributionControl: false,
        });

        map.on("dragend", () => console.log(map.getCenter()));
        mapRef.current = map;

        return () => {
            map.remove();
            mapRef.current = null;
            markersRef.current = [];
        };
    }, [accessToken]);

    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;

        for (const marker of markersRef.current) marker.remove();
        markersRef.current = [];

        for (const [index, pin] of pins.entries()) {
            const marker = createPinMarker(pin, pins.length - index);
            marker.addTo(map);
            markersRef.current.push(marker);
        }

        if (userLngLat) {
            const userMarker = new mapbox.Marker({ color: USER_MARKER_COLOR });
            userMarker.setLngLat(userLngLat);
            userMarker.setPopup(
                new mapbox.Popup({ className: POPUP_CLASS_NAME }).setText("Your current location"),
            );
            userMarker.addTo(map);
            markersRef.current.push(userMarker);
        }
    }, [pins, userLngLat]);

    return <div className={clsx("isolate", className)} ref={container} />;
}
