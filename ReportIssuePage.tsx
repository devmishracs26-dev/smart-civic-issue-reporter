import React, { useMemo, useState } from "react";
import { Crosshair, MapPin, Search, Upload, X } from "lucide-react";
import { LeafletIssueMap } from "../components/LeafletIssueMap";
import { SafeIssueImage } from "../components/SafeIssueImage";
import { StatusIndicator } from "../components/StatusIndicator";
import {
  ISSUE_CATEGORIES,
  LANDMARK_PRESETS,
  NEUTRAL_CAMPUS_CENTER,
} from "../data/seedData";
import { sanitizePhotoPath } from "../store/civicStore";
import { DemoPersona, IssueCategory, IssueRecord } from "../types/civic";
import { findDuplicateOpenIssues } from "../utils/duplicateMatcher";

interface KnownPlaceOption {
  place_id: string;
  display_name: string;
  lat: string;
  lon: string;
  name: string;
  source: "local" | "photon";
}

const KNOWN_LANDMARKS: Array<{ name: string; lat: number; lng: number }> = [
  { name: "GLA University Mathura", lat: 27.60570, lng: 77.59330 },
  { name: "Lecture Hall Complex Gate", lat: 27.60610, lng: 77.59380 },
  { name: "Central Library", lat: 27.60520, lng: 77.59290 },
  { name: "Boys Hostel Block", lat: 27.60460, lng: 77.59410 },
  { name: "Mathura Junction", lat: 27.49240, lng: 77.67370 },
  { name: "Chaumuhan", lat: 27.63820, lng: 77.57150 },
];

interface ReportIssuePageProps {
  issues: IssueRecord[];
  activePersona: DemoPersona;
  onSubmitReport: (payload: {
    category: IssueCategory;
    landmark: string;
    latitude: number;
    longitude: number;
    description: string;
    photoPath?: string;
  }) => void;
  onFollowExistingIssue: (issueId: string) => void;
  onCancel: () => void;
}

/**
 * Resizes uploaded images client-side (max width 960px, JPEG quality 0.75)
 * before saving as data URLs in photos(issue_id, path), avoiding localStorage quota crashes.
 */
function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected file."));
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result.startsWith("data:image/")) {
        reject(new Error("Please select a valid image file."));
        return;
      }

      const img = new Image();
      img.onload = () => {
        const maxWidth = 960;
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", 0.75);
        resolve(compressed);
      };
      img.onerror = () => reject(new Error("Failed to decode image file."));
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function ReportIssuePage({
  issues,
  activePersona,
  onSubmitReport,
  onFollowExistingIssue,
  onCancel,
}: ReportIssuePageProps) {
  const [category, setCategory] = useState<IssueCategory>(
    "Garbage/Overflowing Bin"
  );
  const [selectedPreset, setSelectedPreset] = useState<string>("");
  const [landmark, setLandmark] = useState<string>("");
  const [latitude, setLatitude] = useState<string>(
    NEUTRAL_CAMPUS_CENTER.latitude.toFixed(5)
  );
  const [longitude, setLongitude] = useState<string>(
    NEUTRAL_CAMPUS_CENTER.longitude.toFixed(5)
  );
  const [hasMovedPin, setHasMovedPin] = useState<boolean>(false);
  const [geoStatus, setGeoStatus] = useState<{
    loading: boolean;
    message: string;
    isError: boolean;
  }>({ loading: false, message: "", isError: false });

  const [description, setDescription] = useState<string>("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string>("");
  const [photoFileName, setPhotoFileName] = useState<string>("");
  const [photoError, setPhotoError] = useState<string>("");
  const [formError, setFormError] = useState<string>("");

  const [placeQuery, setPlaceQuery] = useState<string>("");
  const [placeResults, setPlaceResults] = useState<KnownPlaceOption[]>([]);
  const [placeLookupLoading, setPlaceLookupLoading] = useState<boolean>(false);
  const [placeLookupError, setPlaceLookupError] = useState<string>("");
  const [zoomRequest, setZoomRequest] = useState<{
    zoom: number;
    nonce: number;
  } | null>(null);

  const numericLat = Number.parseFloat(latitude);
  const numericLng = Number.parseFloat(longitude);
  const hasValidCoords =
    !Number.isNaN(numericLat) &&
    !Number.isNaN(numericLng) &&
    numericLat >= -90 &&
    numericLat <= 90 &&
    numericLng >= -180 &&
    numericLng <= 180;

  const shouldCheckDuplicates =
    landmark.trim().length >= 3 || hasMovedPin;

  const duplicateMatches = useMemo(() => {
    if (!shouldCheckDuplicates || !hasValidCoords) return [];
    return findDuplicateOpenIssues({
      issues,
      category,
      landmark,
      latitude: numericLat,
      longitude: numericLng,
    });
  }, [
    shouldCheckDuplicates,
    hasValidCoords,
    issues,
    category,
    landmark,
    numericLat,
    numericLng,
  ]);

  const applyPlaceSelection = (item: {
    display_name: string;
    lat: string;
    lon: string;
    name?: string;
  }) => {
    const parsedLat = Number.parseFloat(item.lat);
    const parsedLng = Number.parseFloat(item.lon);
    if (Number.isNaN(parsedLat) || Number.isNaN(parsedLng)) return;

    setLatitude(parsedLat.toFixed(5));
    setLongitude(parsedLng.toFixed(5));
    setHasMovedPin(true);
    setZoomRequest({ zoom: 17, nonce: Date.now() });
    setGeoStatus({ loading: false, message: "", isError: false });

    // Pre-fill Landmark only if Landmark is currently empty
    setLandmark((prev) => {
      if (prev.trim().length > 0) return prev;
      const shortName =
        item.name?.trim() || item.display_name.split(",")[0].trim();
      return shortName;
    });
  };

  const handleFindOnMap = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = placeQuery.trim();
    if (!q) {
      setPlaceLookupError(
        "Place lookup unavailable — click map or enter coordinates"
      );
      setPlaceResults([]);
      return;
    }

    setPlaceLookupError("");

    // 1. Check local known landmarks FIRST (case-insensitive substring match)
    const qNorm = q
      .toLowerCase()
      .replace(/[,]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const localMatches: KnownPlaceOption[] = KNOWN_LANDMARKS.filter((lm) => {
      const nameLower = lm.name.toLowerCase();
      return nameLower.includes(qNorm) || qNorm.includes(nameLower);
    }).map((lm, idx) => ({
      place_id: `local-${idx}-${lm.name}`,
      display_name: `${lm.name} (Local Campus / Regional Landmark)`,
      lat: lm.lat.toFixed(5),
      lon: lm.lng.toFixed(5),
      name: lm.name,
      source: "local",
    }));

    if (localMatches.length > 0) {
      setPlaceResults(localMatches);
      applyPlaceSelection(localMatches[0]);
      return;
    }

    // 2. Only call Photon if no local landmark matched
    setPlaceLookupLoading(true);
    try {
      const url = `https://photon.komoot.io/api/?limit=5&q=${encodeURIComponent(
        q
      )}`;
      const response = await fetch(url, {
        headers: {
          Accept: "application/json",
        },
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      const features = Array.isArray(data?.features) ? data.features : [];
      const photonMatches: KnownPlaceOption[] = [];

      features.forEach((feat: unknown, idx: number) => {
        if (!feat || typeof feat !== "object") return;
        const f = feat as {
          geometry?: { coordinates?: unknown[] };
          properties?: Record<string, unknown>;
        };
        const coords = f.geometry?.coordinates;
        if (!Array.isArray(coords) || coords.length < 2) return;
        const lng = Number(coords[0]);
        const lat = Number(coords[1]);
        if (Number.isNaN(lat) || Number.isNaN(lng)) return;

        const props = f.properties ?? {};
        const namePart =
          typeof props.name === "string" ? props.name.trim() : "";
        const parts = [
          namePart,
          typeof props.street === "string" ? props.street.trim() : "",
          typeof props.city === "string"
            ? props.city.trim()
            : typeof props.town === "string"
              ? props.town.trim()
              : typeof props.village === "string"
                ? props.village.trim()
                : "",
          typeof props.state === "string" ? props.state.trim() : "",
          typeof props.country === "string" ? props.country.trim() : "",
        ].filter(Boolean);

        const displayName =
          parts.join(", ") || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

        photonMatches.push({
          place_id: `photon-${String(props.osm_id ?? idx)}-${idx}`,
          display_name: displayName,
          lat: lat.toFixed(5),
          lon: lng.toFixed(5),
          name: namePart || displayName.split(",")[0].trim(),
          source: "photon",
        });
      });

      if (photonMatches.length === 0) {
        setPlaceResults([]);
        setPlaceLookupError(
          "Place lookup unavailable — click map or enter coordinates"
        );
        return;
      }

      setPlaceResults(photonMatches);
      applyPlaceSelection(photonMatches[0]);
    } catch {
      setPlaceResults([]);
      setPlaceLookupError(
        "Place lookup unavailable — click map or enter coordinates"
      );
    } finally {
      setPlaceLookupLoading(false);
    }
  };

  const handlePresetChange = (presetName: string) => {
    setSelectedPreset(presetName);
    const match = LANDMARK_PRESETS.find((p) => p.name === presetName);
    if (match) {
      setLandmark(match.name);
      setLatitude(match.latitude.toFixed(5));
      setLongitude(match.longitude.toFixed(5));
      setHasMovedPin(true);
      setZoomRequest({ zoom: 17, nonce: Date.now() });
      setGeoStatus({ loading: false, message: "", isError: false });
    }
  };

  const handleMapPick = (lat: number, lng: number) => {
    setLatitude(lat.toFixed(5));
    setLongitude(lng.toFixed(5));
    setHasMovedPin(true);
    setGeoStatus({ loading: false, message: "", isError: false });
  };

  const handleManualLatChange = (value: string) => {
    setLatitude(value);
    const parsed = Number.parseFloat(value);
    if (!Number.isNaN(parsed)) {
      setHasMovedPin(
        parsed.toFixed(5) !== NEUTRAL_CAMPUS_CENTER.latitude.toFixed(5) ||
          longitude !== NEUTRAL_CAMPUS_CENTER.longitude.toFixed(5)
      );
    }
  };

  const handleManualLngChange = (value: string) => {
    setLongitude(value);
    const parsed = Number.parseFloat(value);
    if (!Number.isNaN(parsed)) {
      setHasMovedPin(
        latitude !== NEUTRAL_CAMPUS_CENTER.latitude.toFixed(5) ||
          parsed.toFixed(5) !== NEUTRAL_CAMPUS_CENTER.longitude.toFixed(5)
      );
    }
  };

  const handleUseCurrentLocation = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoStatus({
        loading: false,
        message:
          "Geolocation is unavailable in this browser. Click the map or enter coordinates manually.",
        isError: true,
      });
      return;
    }

    setGeoStatus({
      loading: true,
      message: "Requesting device location...",
      isError: false,
    });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(5));
        const lng = Number(position.coords.longitude.toFixed(5));
        setLatitude(lat.toFixed(5));
        setLongitude(lng.toFixed(5));
        setHasMovedPin(true);
        setZoomRequest({ zoom: 17, nonce: Date.now() });
        setGeoStatus({
          loading: false,
          message: `Pin updated to current location (${lat.toFixed(5)}, ${lng.toFixed(5)}).`,
          isError: false,
        });
      },
      (err) => {
        const reason =
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied."
            : err.code === err.TIMEOUT
              ? "Location request timed out."
              : "Current location is unavailable.";
        setGeoStatus({
          loading: false,
          message: `${reason} Click the OpenStreetMap canvas, choose a landmark preset, or type coordinates manually.`,
          isError: true,
        });
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 0 }
    );
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    setPhotoError("");
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setPhotoError("Only image files (PNG, JPG, WebP) are supported.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setPhotoError("Image must be smaller than 10 MB.");
      return;
    }

    try {
      const dataUrl = await resizeImageToDataUrl(file);
      const safePath = sanitizePhotoPath(dataUrl);
      if (!safePath) {
        setPhotoError("Could not validate uploaded image data.");
        return;
      }
      setPhotoDataUrl(safePath);
      setPhotoFileName(file.name);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : "Failed to process image."
      );
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError("");

    if (!landmark.trim()) {
      setFormError("Please enter or select a clear campus landmark.");
      return;
    }
    if (!hasValidCoords) {
      setFormError("Please provide valid numeric latitude and longitude values.");
      return;
    }
    if (description.trim().length < 10) {
      setFormError(
        "Please provide a short description (at least 10 characters) so staff can locate and fix the issue."
      );
      return;
    }

    onSubmitReport({
      category,
      landmark: landmark.trim(),
      latitude: Number(numericLat.toFixed(5)),
      longitude: Number(numericLng.toFixed(5)),
      description: description.trim(),
      photoPath: photoDataUrl ? sanitizePhotoPath(photoDataUrl) : undefined,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Report Issue
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Submit a new civic maintenance report as{" "}
          <strong className="font-semibold text-slate-900">
            {activePersona.name}
          </strong>
          . All new reports enter the ledger as{" "}
          <span className="font-semibold text-amber-700">Open</span> and{" "}
          <span className="font-medium text-slate-800">Unassigned</span>.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <form
            onSubmit={handleSubmit}
            className="border border-slate-200 rounded-lg bg-white p-5 sm:p-6 space-y-5"
          >
            {/* Category */}
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-900">
                Issue Category
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ISSUE_CATEGORIES.map((cat) => {
                  const selected = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      aria-pressed={selected}
                      className={`px-3.5 py-2.5 text-left text-sm font-medium rounded-md border transition-colors cursor-pointer ${
                        selected
                          ? "border-blue-600 bg-blue-50 text-blue-700"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Landmark Preset & Custom Input */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="landmark-preset"
                  className="block text-sm font-semibold text-slate-900"
                >
                  Landmark Preset
                </label>
                <select
                  id="landmark-preset"
                  value={selectedPreset}
                  onChange={(e) => handlePresetChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">Select a preset or enter below...</option>
                  {LANDMARK_PRESETS.map((lm) => (
                    <option key={lm.name} value={lm.name}>
                      {lm.name} ({lm.sector})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="landmark-input"
                  className="block text-sm font-semibold text-slate-900"
                >
                  Landmark / Spot Name
                </label>
                <input
                  id="landmark-input"
                  type="text"
                  value={landmark}
                  onChange={(e) => {
                    setLandmark(e.target.value);
                    setSelectedPreset("");
                  }}
                  placeholder="e.g. Lecture Hall Complex Gate"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>
            </div>

            {/* Coordinates + Use Current Location */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  Pin Coordinates (5 decimals)
                </span>
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  disabled={geoStatus.loading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {geoStatus.loading
                      ? "Locating..."
                      : "Use Current Location"}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label
                    htmlFor="latitude-input"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Latitude
                  </label>
                  <input
                    id="latitude-input"
                    type="number"
                    step="0.00001"
                    value={latitude}
                    onChange={(e) => handleManualLatChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="longitude-input"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Longitude
                  </label>
                  <input
                    id="longitude-input"
                    type="number"
                    step="0.00001"
                    value={longitude}
                    onChange={(e) => handleManualLngChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    required
                  />
                </div>
              </div>

              {geoStatus.message && (
                <p
                  role={geoStatus.isError ? "alert" : "status"}
                  className={`text-xs px-3 py-2 rounded-md border ${
                    geoStatus.isError
                      ? "text-amber-800 bg-amber-50 border-amber-200"
                      : "text-blue-800 bg-blue-50 border-blue-200"
                  }`}
                >
                  {geoStatus.message}
                </p>
              )}
            </div>

            {/* Duplicate Suggestion Panel (only after landmark >= 3 chars OR pin moved) */}
            {shouldCheckDuplicates && duplicateMatches.length > 0 && (
              <div
                aria-label="Possible duplicate open issues"
                className="border border-amber-300 bg-amber-50/50 rounded-lg p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Possible Existing Open{" "}
                    {duplicateMatches.length === 1 ? "Issue" : "Issues"} Nearby
                  </span>
                  <span className="px-2 py-0.5 text-[11px] font-medium bg-white border border-slate-300 rounded text-slate-700">
                    Rule-based proximity + token matcher (labelled mock)
                  </span>
                </div>

                <ul className="divide-y divide-amber-200/80 border border-amber-200 rounded-md bg-white">
                  {duplicateMatches.map((match) => (
                    <li
                      key={match.issue.id}
                      className="p-3.5 flex flex-wrap items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                          <span className="font-mono font-bold text-slate-900 tabular-nums">
                            {match.issue.id}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">
                            ·
                          </span>
                          <span className="font-semibold text-amber-700 font-mono tabular-nums">
                            {match.score}% match
                          </span>
                          <span aria-hidden="true" className="text-slate-400">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-slate-600">
                            {match.distanceMeters} m away
                          </span>
                          <span aria-hidden="true" className="text-slate-400">
                            ·
                          </span>
                          <StatusIndicator status={match.issue.status} />
                        </div>

                        <p className="text-sm font-semibold text-slate-900">
                          {match.issue.landmark} — {match.issue.category}
                        </p>

                        <p className="text-xs text-slate-600">
                          Breakdown: Category +{match.categoryScore} · Landmark
                          tokens +{match.landmarkScore}
                          {match.sharedTokens.length > 0
                            ? ` (${match.sharedTokens.join(", ")})`
                            : ""}{" "}
                          · Proximity &le;150m +{match.proximityScore}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onFollowExistingIssue(match.issue.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Follow existing issue
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Description */}
            <div className="space-y-1.5">
              <label
                htmlFor="description-input"
                className="block text-sm font-semibold text-slate-900"
              >
                Issue Description
              </label>
              <textarea
                id="description-input"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the exact issue, severity, and any safety or access details..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>

            {/* Local Photo Upload (resized max 960px, JPEG 0.75) */}
            <div className="space-y-2">
              <label
                htmlFor="photo-upload"
                className="block text-sm font-semibold text-slate-900"
              >
                Attach Photo (Optional)
              </label>

              {!photoDataUrl ? (
                <label
                  htmlFor="photo-upload"
                  className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded-md bg-slate-50 px-4 py-6 text-center hover:border-blue-500 hover:bg-blue-50/30 transition-colors cursor-pointer"
                >
                  <Upload
                    className="w-5 h-5 text-slate-500 mb-2"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-medium text-slate-800">
                    Choose a local image file
                  </span>
                  <span className="mt-1 text-xs text-slate-500">
                    Resized client-side (max 960px, JPEG 75%) and stored as a data URL
                  </span>
                  <input
                    id="photo-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              ) : (
                <div className="flex items-start gap-4 p-3 border border-slate-200 rounded-md bg-slate-50">
                  <SafeIssueImage
                    src={photoDataUrl}
                    alt="Uploaded civic issue preview"
                    className="w-28 h-20 rounded object-cover border border-slate-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {photoFileName || "Attached Photo"}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Compressed JPEG ready for localStorage
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoDataUrl("");
                        setPhotoFileName("");
                      }}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Remove photo</span>
                    </button>
                  </div>
                </div>
              )}

              {photoError && (
                <p className="text-xs font-medium text-red-600" role="alert">
                  {photoError}
                </p>
              )}
            </div>

            {formError && (
              <div
                role="alert"
                className="px-3.5 py-2.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md"
              >
                {formError}
              </div>
            )}

            {/* Actions */}
            <div className="pt-2 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors cursor-pointer"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>

        {/* Interactive Leaflet Map Picker + Nominatim Search */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-4">
          <div className="border border-slate-200 rounded-lg bg-white p-3.5 space-y-2.5">
            <form
              onSubmit={handleFindOnMap}
              className="flex flex-wrap sm:flex-nowrap items-center gap-2"
            >
              <div className="relative flex-1 min-w-[180px]">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={placeQuery}
                  onChange={(e) => setPlaceQuery(e.target.value)}
                  placeholder="Search place / address"
                  aria-label="Search place / address"
                  className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <button
                type="submit"
                disabled={placeLookupLoading}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {placeLookupLoading ? "Searching..." : "Find on Map"}
              </button>
            </form>

            {placeLookupError && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                {placeLookupError}
              </p>
            )}

            {placeResults.length > 0 && (
              <ul
                aria-label="Place search suggestions"
                className="divide-y divide-slate-200 border border-slate-200 rounded-md max-h-40 overflow-y-auto"
              >
                {placeResults.map((res) => (
                  <li key={res.place_id}>
                    <button
                      type="button"
                      onClick={() => applyPlaceSelection(res)}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 transition-colors cursor-pointer space-y-0.5"
                    >
                      <div className="font-medium text-slate-900 line-clamp-1">
                        {res.display_name}
                      </div>
                      <div className="font-mono tabular-nums text-[11px] text-slate-500">
                        {Number.parseFloat(res.lat).toFixed(5)},{" "}
                        {Number.parseFloat(res.lon).toFixed(5)}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <LeafletIssueMap
            mode="pick"
            pickedLat={hasValidCoords ? numericLat : NEUTRAL_CAMPUS_CENTER.latitude}
            pickedLng={hasValidCoords ? numericLng : NEUTRAL_CAMPUS_CENTER.longitude}
            onPickLocation={handleMapPick}
            zoomRequest={zoomRequest}
            heightClass="h-[380px]"
          />

          <div className="border border-slate-200 rounded-lg bg-white p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <MapPin className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Campus Landmark Presets</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {LANDMARK_PRESETS.map((lm) => (
                <button
                  key={lm.name}
                  type="button"
                  onClick={() => handlePresetChange(lm.name)}
                  className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer ${
                    landmark === lm.name
                      ? "bg-blue-50 border-blue-200 text-blue-700"
                      : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {lm.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
