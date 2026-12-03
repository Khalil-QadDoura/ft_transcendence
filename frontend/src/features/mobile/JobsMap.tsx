import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
// Bundled with the app: the map never asks a CDN for its marker images.
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import type { Job } from "../jobs/types";

// The jobs map of Dynamic mode. This module (Leaflet and its CSS included) is loaded only
// when the map is shown, so the list view never contacts the OpenStreetMap tile servers.
// The privacy policy says so (section 5, OpenStreetMap).

export const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION =
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>';
/** Dubai, where WOZU's jobs are, until there is a job or a position to show. */
const DEFAULT_CENTER: L.LatLngTuple = [25.2048, 55.2708];

const icon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  shadowSize: [41, 41],
});

type Place = { lat: number; lng: number };

function located(job: Job) {
  return (
    Number.isFinite(job.latitude) &&
    Number.isFinite(job.longitude) &&
    Math.abs(job.latitude) <= 90 &&
    Math.abs(job.longitude) <= 180
  );
}

export default function JobsMap({
  jobs,
  userLocation,
  radiusKm,
  rtl,
  label,
  zoomIn,
  zoomOut,
  onSelect,
}: {
  jobs: Job[];
  userLocation: Place | null;
  radiusKm?: number;
  rtl: boolean;
  label: string;
  zoomIn: string;
  zoomOut: string;
  onSelect: (job: Job) => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  });

  // The map itself. The controls sit at the inline-start top and the attribution at the
  // inline-end bottom, so in Arabic they swap sides with the rest of the page.
  useEffect(() => {
    if (!node.current) return;
    const created = L.map(node.current, {
      center: DEFAULT_CENTER,
      zoom: 11,
      zoomControl: false,
      attributionControl: false,
    });
    L.control
      .zoom({
        position: rtl ? "topright" : "topleft",
        zoomInTitle: zoomIn,
        zoomOutTitle: zoomOut,
      })
      .addTo(created);
    L.control
      .attribution({ position: rtl ? "bottomleft" : "bottomright" })
      .addTo(created);
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(
      created,
    );
    layer.current = L.layerGroup().addTo(created);
    map.current = created;
    // The map box changes size with the window and the side-by-side layout.
    const resize =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(() => created.invalidateSize())
        : null;
    resize?.observe(node.current);
    return () => {
      resize?.disconnect();
      created.remove();
      map.current = null;
      layer.current = null;
    };
  }, [rtl, zoomIn, zoomOut]);

  // Markers, the user's position and the search radius.
  useEffect(() => {
    const current = map.current;
    const group = layer.current;
    if (!current || !group) return;
    group.clearLayers();
    const points: L.LatLngTuple[] = [];
    for (const job of jobs.filter(located)) {
      const point: L.LatLngTuple = [job.latitude, job.longitude];
      points.push(point);
      L.marker(point, {
        icon,
        title: job.title,
        alt: job.title,
        keyboard: true,
      })
        .on("click", () => select.current(job))
        .addTo(group);
    }
    if (userLocation) {
      const here: L.LatLngTuple = [userLocation.lat, userLocation.lng];
      points.push(here);
      // Colors come from the theme: the shapes paint with currentColor and the class
      // sets the text color.
      if (radiusKm)
        L.circle(here, {
          radius: radiusKm * 1000,
          color: "currentColor",
          fillColor: "currentColor",
          fillOpacity: 0.06,
          weight: 1,
          interactive: false,
          className: "text-ink",
        }).addTo(group);
      L.circleMarker(here, {
        radius: 8,
        color: "currentColor",
        fillColor: "currentColor",
        fillOpacity: 1,
        weight: 3,
        interactive: false,
        className: "text-ink",
      }).addTo(group);
    }
    if (!points.length) return;
    const size = current.getSize();
    if (!size.x || !size.y) current.setView(points[0], 12);
    else if (points.length === 1) current.setView(points[0], 13);
    else current.fitBounds(L.latLngBounds(points), { padding: [32, 32] });
  }, [jobs, userLocation, radiusKm]);

  return (
    <div
      ref={node}
      role="region"
      aria-label={label}
      data-testid="jobs-map"
      className="size-full"
    />
  );
}
