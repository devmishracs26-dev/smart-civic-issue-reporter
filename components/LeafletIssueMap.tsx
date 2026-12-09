import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { NEUTRAL_CAMPUS_CENTER } from "../data/seedData";
import { IssueRecord, IssueStatus } from "../types/civic";

interface LeafletIssueMapProps {
  mode: "browse" | "pick" | "focus";
  issues?: IssueRecord[];
  selectedIssueId?: string;
  onSelectIssue?: (issueId: string) => void;
  pickedLat?: number;
  pickedLng?: number;
  onPickLocation?: (lat: number, lng: number) => void;
  zoomRequest?: { zoom: number; nonce: number } | null;
  heightClass?: string;
}

function getPinColor(status: IssueStatus): string {
  if (status === "Open") return "#D97706";
  if (status === "In Progress") return "#2563EB";
  return "#059669";
}

function createPinIcon(
  color: string,
  label?: string,
  highlighted = false
): L.DivIcon {
  const ring = highlighted
    ? `<span style="position:absolute;inset:-6px;border-radius:9999px;border:2px solid #2563EB;background:rgba(37,99,235,0.14);"></span>`
    : "";
  const tag = label
    ? `<span style="position:absolute;left:50%;bottom:30px;transform:translateX(-50%);background:${
        highlighted ? "#0F172A" : "#FFFFFF"
      };color:${highlighted ? "#FFFFFF" : "#0F172A"};border:1px solid ${
        highlighted ? "#0F172A" : "#CBD5E1"
      };border-radius:4px;padding:1px 5px;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:600;white-space:nowrap;box-shadow:0 1px 2px rgba(0,0,0,0.08);">${label}</span>`
    : "";

  return L.divIcon({
    className: "",
    iconSize: [24, 30],
    iconAnchor: [12, 30],
    popupAnchor: [0, -28],
    html: `<div style="position:relative;width:24px;height:30px;display:flex;align-items:center;justify-content:center;">
      ${tag}
      ${ring}
      <svg width="24" height="30" viewBox="0 0 24 30" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:relative;z-index:1;">
        <path d="M12 29C12 29 22 18.7 22 11.5C22 5.7 17.5 1 12 1C6.5 1 2 5.7 2 11.5C2 18.7 12 29 12 29Z" fill="${color}" stroke="#FFFFFF" stroke-width="2"/>
        <circle cx="12" cy="11.5" r="3.5" fill="#FFFFFF"/>
      </svg>
    </div>`,
  });
}

export function LeafletIssueMap({
  mode,
  issues = [],
  selectedIssueId,
  onSelectIssue,
  pickedLat,
  pickedLng,
  onPickLocation,
  zoomRequest,
  heightClass = "h-[360px]",
}: LeafletIssueMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const pickMarkerRef = useRef<L.Marker | null>(null);
  const lastBrowseSignatureRef = useRef<string>("");
  const lastZoomNonceRef = useRef<number>(0);
  const onPickRef = useRef(onPickLocation);
  const onSelectRef = useRef(onSelectIssue);

  useEffect(() => {
    onPickRef.current = onPickLocation;
  }, [onPickLocation]);

  useEffect(() => {
    onSelectRef.current = onSelectIssue;
  }, [onSelectIssue]);

  // Initialize Leaflet map once centered on GLA University, Mathura (or issue/picked location)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialLat =
      mode === "pick" && pickedLat !== undefined
        ? pickedLat
        : mode === "focus" && issues[0]
          ? issues[0].latitude
          : NEUTRAL_CAMPUS_CENTER.latitude;
    const initialLng =
      mode === "pick" && pickedLng !== undefined
        ? pickedLng
        : mode === "focus" && issues[0]
          ? issues[0].longitude
          : NEUTRAL_CAMPUS_CENTER.longitude;

    const map = L.map(el, {
      center: [initialLat, initialLng],
      zoom: mode === "focus" ? 17 : 16,
      scrollWheelZoom: mode !== "focus",
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);

    if (mode === "pick") {
      map.on("click", (e: L.LeafletMouseEvent) => {
        const nextLat = Number(e.latlng.lat.toFixed(5));
        const nextLng = Number(e.latlng.lng.toFixed(5));
        onPickRef.current?.(nextLat, nextLng);
      });
    }

    mapRef.current = map;
    layerGroupRef.current = group;
    lastBrowseSignatureRef.current = "";

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      pickMarkerRef.current = null;
      lastBrowseSignatureRef.current = "";
    };
  }, [mode]);

  // Sync browse & focus pins
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group || mode === "pick") return;

    group.clearLayers();

    if (mode === "focus") {
      const target = issues[0];
      if (!target) return;
      const marker = L.marker([target.latitude, target.longitude], {
        icon: createPinIcon(getPinColor(target.status), target.id, true),
        interactive: false,
      });
      marker.addTo(group);
      map.setView([target.latitude, target.longitude], 17, { animate: false });
      return;
    }

    // Browse mode
    const boundsPoints: L.LatLngExpression[] = [];
    for (const issue of issues) {
      const isSelected = issue.id === selectedIssueId;
      const marker = L.marker([issue.latitude, issue.longitude], {
        icon: createPinIcon(getPinColor(issue.status), issue.id, isSelected),
      });
      marker.on("click", () => {
        onSelectRef.current?.(issue.id);
      });
      marker.addTo(group);
      boundsPoints.push([issue.latitude, issue.longitude]);
    }

    const browseSignature = issues
      .map((i) => `${i.id}:${i.latitude}:${i.longitude}`)
      .join("|");

    if (
      boundsPoints.length > 0 &&
      browseSignature !== lastBrowseSignatureRef.current
    ) {
      map.fitBounds(L.latLngBounds(boundsPoints), {
        padding: [40, 40],
        maxZoom: 17,
      });
      lastBrowseSignatureRef.current = browseSignature;
    }
  }, [mode, issues, selectedIssueId]);

  // Sync Report Issue pick pin when coordinates change manually, via map click, Nominatim, preset, or geolocation
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group || mode !== "pick") return;
    if (pickedLat === undefined || pickedLng === undefined) return;
    if (Number.isNaN(pickedLat) || Number.isNaN(pickedLng)) return;

    if (!pickMarkerRef.current) {
      const marker = L.marker([pickedLat, pickedLng], {
        icon: createPinIcon("#2563EB", undefined, true),
        draggable: true,
      });
      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        onPickRef.current?.(
          Number(pos.lat.toFixed(5)),
          Number(pos.lng.toFixed(5))
        );
      });
      marker.addTo(group);
      pickMarkerRef.current = marker;
    } else {
      pickMarkerRef.current.setLatLng([pickedLat, pickedLng]);
    }

    if (zoomRequest && zoomRequest.nonce !== lastZoomNonceRef.current) {
      lastZoomNonceRef.current = zoomRequest.nonce;
      map.setView([pickedLat, pickedLng], zoomRequest.zoom, { animate: true });
    } else {
      map.setView([pickedLat, pickedLng], map.getZoom(), { animate: true });
    }
  }, [mode, pickedLat, pickedLng, zoomRequest]);

  return (
    <div className="border border-slate-200 bg-slate-50 rounded-lg overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-white border-b border-slate-200">
        <span className="text-xs font-semibold text-slate-900">
          {mode === "pick"
            ? "OpenStreetMap Pin Picker — Click or drag pin"
            : mode === "focus"
              ? "Issue Location (Read-Only Pin)"
              : "Live Campus Map (GLA University, Mathura)"}
        </span>
        <span className="text-[11px] font-mono tabular-nums text-slate-500">
          {mode === "pick" &&
          pickedLat !== undefined &&
          pickedLng !== undefined &&
          !Number.isNaN(pickedLat) &&
          !Number.isNaN(pickedLng)
            ? `${pickedLat.toFixed(5)}, ${pickedLng.toFixed(5)}`
            : `${issues.length} ${issues.length === 1 ? "pin" : "pins"}`}
        </span>
      </div>

      <div
        ref={containerRef}
        className={`w-full bg-slate-100 z-0 ${heightClass}`}
        aria-label="OpenStreetMap interactive campus map"
      />

      <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 bg-white border-t border-slate-200 text-xs text-slate-600">
        {mode === "pick" ? (
          <span>
            Click anywhere on the map, drag the pin, search a place above, or edit coordinates.
          </span>
        ) : (
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" />
              Open
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
              In Progress
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
              Resolved
            </span>
          </div>
        )}
        <span className="text-[11px] text-slate-500">Leaflet · OSM</span>
      </div>
    </div>
  );
}
