import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  MapPin,
  Trash2,
  HelpCircle,
  AlertTriangle,
  Loader2,
  Camera,
  RefreshCw,
} from "lucide-react";
import { BoreholeLocation } from "@/pages/GeoTechReport";

interface BoreholeMapSelectorProps {
  centerLatitude?: number;
  centerLongitude?: number;
  selectedLocations: BoreholeLocation[];
  onChange: (locations: BoreholeLocation[]) => void;
  siteImage: File | string | null;
  onSiteImageChange: (image: File | null) => void;
  errors?: Record<string, string>;
  zoom?: number;
}

export default function BoreholeMapSelector({
  centerLatitude,
  centerLongitude,
  selectedLocations,
  onChange,
  siteImage,
  onSiteImageChange,
  errors = {},
  zoom = 14,
}: BoreholeMapSelectorProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<{ [id: string]: maplibregl.Marker }>({});
  const siteMarkerRef = useRef<maplibregl.Marker | null>(null);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // States for manual coordinate input
  const [isManualInput, setIsManualInput] = useState(false);
  const [manualLat, setManualLat] = useState("");
  const [manualLng, setManualLng] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);

  // Keep refs to avoid stale closures in MapLibre event handlers
  const selectedLocationsRef = useRef(selectedLocations);
  selectedLocationsRef.current = selectedLocations;

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Retrieve MapTiler API Key from Vite env variables
  const apiKey = import.meta.env.VITE_MAPTILER_API_KEY || "3HyTgyxAm5khYIFRELaj";

  // Determine center coordinates: use project coords if valid, fallback to Sydney
  const parsedLat = centerLatitude && !isNaN(centerLatitude) ? centerLatitude : -33.8688;
  const parsedLng = centerLongitude && !isNaN(centerLongitude) ? centerLongitude : 151.2093;

  // Handle Object URL lifecycle for File preview to prevent memory leaks
  useEffect(() => {
    if (!siteImage) {
      setPreviewUrl(null);
      return;
    }

    if (siteImage instanceof File) {
      const url = URL.createObjectURL(siteImage);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    } else if (typeof siteImage === "string") {
      setPreviewUrl(siteImage);
    }
  }, [siteImage]);

  // Initialize Map
  useEffect(() => {
    if (!apiKey) {
      setMapError("MapTiler API Key is missing. Please set VITE_MAPTILER_API_KEY in your environment variables.");
      return;
    }

    // Only initialize if previewUrl is not set (i.e. map selection mode is active)
    if (previewUrl || !mapContainerRef.current) return;

    let map: maplibregl.Map | null = null;
    try {
      const styleUrl = `https://api.maptiler.com/maps/hybrid/style.json?key=${apiKey}`;

      map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: styleUrl,
        center: [parsedLng, parsedLat],
        zoom: zoom,
        preserveDrawingBuffer: true, // Crucial for html2canvas to capture the WebGL content
      } as any);

      mapRef.current = map;

      // Add navigation controls (zoom in/out, compass)
      map.addControl(new maplibregl.NavigationControl(), "top-right");

      map.on("load", () => {
        setIsMapLoaded(true);
      });

      // Handle click events on map to add borehole
      map.on("click", (e) => {
        const { lng, lat } = e.lngLat;
        const currentLocs = selectedLocationsRef.current;

        // Add new location, and automatically re-index labels sequentially
        const newLocation: BoreholeLocation = {
          id: `bh-${Date.now()}`,
          latitude: lat,
          longitude: lng,
          label: `BH-${currentLocs.length + 1}`,
        };

        const updated = [...currentLocs, newLocation];
        onChangeRef.current(updated);
      });

    } catch (err: any) {
      console.error("Failed to initialize MapLibre GL:", err);
      setMapError("Failed to initialize map. Please check your network connection or API key.");
    }

    // Cleanup on unmount
    return () => {
      if (map) {
        // Clean up markers
        Object.values(markersRef.current).forEach((marker) => marker.remove());
        markersRef.current = {};
        if (siteMarkerRef.current) {
          siteMarkerRef.current.remove();
          siteMarkerRef.current = null;
        }
        map.remove();
        mapRef.current = null;
        setIsMapLoaded(false);
      }
    };
  }, [apiKey, previewUrl]);

  // Sync Map center and Project Site Marker if project coordinates change later
  useEffect(() => {
    if (!mapRef.current || !isMapLoaded || previewUrl) return;
    const map = mapRef.current;

    // Pan map to new center
    if (centerLatitude && centerLongitude && !isNaN(centerLatitude) && !isNaN(centerLongitude)) {
      map.easeTo({
        center: [centerLongitude, centerLatitude],
        essential: true,
      });

      // Remove existing site marker if it exists
      if (siteMarkerRef.current) {
        siteMarkerRef.current.remove();
        siteMarkerRef.current = null;
      }

      // Create a blue pin for the project site location
      const el = document.createElement("div");
      el.className = "project-site-marker";
      el.style.width = "32px";
      el.style.height = "32px";
      el.style.display = "flex";
      el.style.alignItems = "center";
      el.style.justifyContent = "center";

      // Premium Blue Pin style using inline styles
      el.innerHTML = `
        <div style="
          position: relative;
          width: 28px;
          height: 28px;
          background-color: #3b82f6;
          border: 2px solid #ffffff;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.15), 0 2px 4px -1px rgba(0, 0, 0, 0.1);
          display: flex;
          align-items: center;
          justify-content: center;
        ">
          <!-- Small dot in the center of the site pin -->
          <div style="
            width: 8px;
            height: 8px;
            background-color: #ffffff;
            border-radius: 50%;
            transform: rotate(45deg);
          "></div>
        </div>
      `;

      const popup = new maplibregl.Popup({
        offset: 15,
        closeButton: false,
        closeOnClick: true,
      }).setHTML(`
        <div style="font-family: ui-sans-serif, system-ui, sans-serif; padding: 4px; font-size: 11px; color: #1e293b;">
          <p style="font-weight: 700; margin: 0 0 2px 0; color: #3b82f6;">Project Site Location</p>
          <p style="margin: 0;">Lat: ${centerLatitude.toFixed(6)}</p>
          <p style="margin: 0;">Lng: ${centerLongitude.toFixed(6)}</p>
        </div>
      `);

      siteMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([centerLongitude, centerLatitude])
        .setPopup(popup)
        .addTo(map);
    }
  }, [centerLatitude, centerLongitude, isMapLoaded, previewUrl]);

  // Sync Markers when selectedLocations changes
  useEffect(() => {
    if (!mapRef.current || !isMapLoaded || previewUrl) return;
    const map = mapRef.current;

    // Get current location IDs
    const currentIds = new Set(selectedLocations.map((loc) => loc.id));

    // Remove markers that are no longer present
    Object.keys(markersRef.current).forEach((id) => {
      if (!currentIds.has(id)) {
        markersRef.current[id].remove();
        delete markersRef.current[id];
      }
    });

    // Add or update markers
    selectedLocations.forEach((location, idx) => {
      const markerId = location.id;
      const expectedLabel = `BH-${idx + 1}`; // Ensure label remains sequential in real-time

      // If marker already exists, check if its label or position needs updating
      let marker = markersRef.current[markerId];

      if (marker) {
        // Update popup HTML with the current sequential label
        const popup = marker.getPopup();
        if (popup) {
          popup.setHTML(`
            <div style="font-family: ui-sans-serif, system-ui, sans-serif; padding: 4px; font-size: 11px; color: #1e293b;">
              <p style="font-weight: 700; margin: 0 0 2px 0; color: #ef4444;">${expectedLabel}</p>
              <p style="margin: 0;">Lat: ${location.latitude.toFixed(6)}</p>
              <p style="margin: 0;">Lng: ${location.longitude.toFixed(6)}</p>
              <p style="margin: 4px 0 0 0; color: #64748b; font-size: 9px;">Click pin directly to delete</p>
            </div>
          `);
        }

        // Update label DOM element inner text
        const markerEl = marker.getElement();
        const labelSpan = markerEl.querySelector("span");
        if (labelSpan) {
          labelSpan.innerText = expectedLabel;
        }
      } else {
        // Create custom DOM element for the pin marker
        const el = document.createElement("div");
        el.className = "custom-borehole-marker";
        el.style.width = "32px";
        el.style.height = "32px";
        el.style.cursor = "pointer";
        el.style.display = "flex";
        el.style.alignItems = "center";
        el.style.justifyContent = "center";

        // Premium Pin style using inline styles
        el.innerHTML = `
          <div style="
            position: relative;
            width: 32px;
            height: 32px;
            background-color: #ef4444;
            border: 2px solid #ffffff;
            border-radius: 50% 50% 50% 0;
            transform: rotate(-45deg);
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.15), 0 2px 4px -1px rgba(0, 0, 0, 0.1);
            display: flex;
            align-items: center;
            justify-content: center;
          ">
            <span style="
              transform: rotate(45deg);
              color: #ffffff;
              font-size: 9px;
              font-weight: 800;
              font-family: sans-serif;
              text-align: center;
            ">${expectedLabel}</span>
          </div>
        `;

        // Remove marker callback when clicked directly on the pin
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          const currentLocs = selectedLocationsRef.current;
          const updated = currentLocs.filter((loc) => loc.id !== location.id);

          // Re-index labels sequentially
          const reindexed = updated.map((loc, index) => ({
            ...loc,
            label: `BH-${index + 1}`,
          }));

          onChangeRef.current(reindexed);
        });

        // Add a premium popup to the marker
        const popup = new maplibregl.Popup({
          offset: 15,
          closeButton: false,
          closeOnClick: true,
        }).setHTML(`
          <div style="font-family: ui-sans-serif, system-ui, sans-serif; padding: 4px; font-size: 11px; color: #1e293b;">
            <p style="font-weight: 700; margin: 0 0 2px 0; color: #ef4444;">${expectedLabel}</p>
            <p style="margin: 0;">Lat: ${location.latitude.toFixed(6)}</p>
            <p style="margin: 0;">Lng: ${location.longitude.toFixed(6)}</p>
            <p style="margin: 4px 0 0 0; color: #64748b; font-size: 9px;">Click pin directly to delete</p>
          </div>
        `);

        // Create the MapLibre Marker and add to map
        marker = new maplibregl.Marker({ element: el })
          .setLngLat([location.longitude, location.latitude])
          .setPopup(popup)
          .addTo(map);

        markersRef.current[markerId] = marker;
      }
    });
  }, [selectedLocations, isMapLoaded, previewUrl]);

  // Capture Map as Site Image using pure 2D canvas compositing
  const handleCapture = () => {
    if (!mapContainerRef.current || !mapRef.current) return;
    setIsCapturing(true);

    const map = mapRef.current;

    // Listen for the render event so we catch the WebGL buffer while it is populated
    map.once("render", () => {
      try {
        const mapCanvas = map.getCanvas();

        // Pixel ratio: WebGL canvas uses device pixels, map.project() returns CSS pixels.
        // Divide device pixel dimensions by pixelRatio to get the CSS pixel space.
        const pixelRatio = window.devicePixelRatio || 1;
        const cssWidth = mapCanvas.width / pixelRatio;
        const cssHeight = mapCanvas.height / pixelRatio;

        // 1. Grab the satellite tile image from the WebGL buffer as a data URL
        const mapDataUrl = mapCanvas.toDataURL("image/png");
        const mapImg = new Image();
        mapImg.onload = () => {
          // 2. Create an offscreen 2D canvas in CSS pixel dimensions
          //    so that map.project() coordinates directly match canvas coordinates
          const offscreenCanvas = document.createElement("canvas");
          offscreenCanvas.width = cssWidth;
          offscreenCanvas.height = cssHeight;
          const ctx = offscreenCanvas.getContext("2d");
          if (!ctx) {
            setIsCapturing(false);
            return;
          }

          // 3. Draw the satellite map tiles scaled to CSS dimensions
          ctx.drawImage(mapImg, 0, 0, cssWidth, cssHeight);

          // 4. Draw the project site marker (blue pin) if it exists
          if (
            centerLatitude &&
            centerLongitude &&
            !isNaN(centerLatitude) &&
            !isNaN(centerLongitude)
          ) {
            // map.project() already returns CSS pixel coordinates
            const sitePixel = map.project([centerLongitude, centerLatitude]);
            const sx = sitePixel.x;
            const sy = sitePixel.y;
            const sr = 10; // radius

            // Blue teardrop pin for site marker
            ctx.save();
            ctx.beginPath();
            ctx.arc(sx, sy - sr, sr, 0, Math.PI * 2);
            ctx.fillStyle = "#3b82f6";
            ctx.fill();
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2;
            ctx.stroke();
            // Pin tail
            ctx.beginPath();
            ctx.moveTo(sx - 5, sy - sr + 4);
            ctx.lineTo(sx, sy + 2);
            ctx.lineTo(sx + 5, sy - sr + 4);
            ctx.fillStyle = "#3b82f6";
            ctx.fill();
            // Inner white dot
            ctx.beginPath();
            ctx.arc(sx, sy - sr, 3.5, 0, Math.PI * 2);
            ctx.fillStyle = "#ffffff";
            ctx.fill();
            ctx.restore();
          }

          // 5. Draw each borehole marker (red pin with label)
          const currentLocs = selectedLocationsRef.current;
          currentLocs.forEach((loc, idx) => {
            // map.project() returns CSS pixel coordinates - directly usable
            const pixel = map.project([loc.longitude, loc.latitude]);
            const px = pixel.x;
            const py = pixel.y;
            const pr = 12;
            const label = loc.label || `BH-${idx + 1}`;

            // Red teardrop pin
            ctx.save();
            ctx.beginPath();
            ctx.arc(px, py - pr, pr, 0, Math.PI * 2);
            ctx.fillStyle = "#ef4444";
            ctx.fill();
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2;
            ctx.stroke();
            // Pin tail
            ctx.beginPath();
            ctx.moveTo(px - 6, py - pr + 5);
            ctx.lineTo(px, py + 4);
            ctx.lineTo(px + 6, py - pr + 5);
            ctx.fillStyle = "#ef4444";
            ctx.fill();
            // Label text
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 8px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(label, px, py - pr);
            ctx.restore();
          });

          // 6. Convert offscreen canvas to a File and save
          offscreenCanvas.toBlob((blob) => {
            if (blob) {
              const file = new File([blob], "borehole_map_image.png", { type: "image/png" });
              onSiteImageChange(file);
            }
            setIsCapturing(false);
          }, "image/png");
        };

        mapImg.onerror = () => {
          console.error("Failed to load map image for compositing.");
          setIsCapturing(false);
        };

        mapImg.src = mapDataUrl;
      } catch (err) {
        console.error("Failed to capture map:", err);
        setIsCapturing(false);
      }
    }); // close map.once("render", ...)

    // Force MapLibre to repaint so the render event fires with a fresh frame
    map.triggerRepaint();
  };

  const handleRemoveImage = () => {
    onSiteImageChange(null);
  };

  // Add coordinate manually
  const handleAddManualLocation = () => {
    const lat = parseFloat(manualLat);
    const lng = parseFloat(manualLng);

    if (isNaN(lat) || lat < -90 || lat > 90) {
      setManualError("Latitude must be between -90 and 90.");
      return;
    }
    if (isNaN(lng) || lng < -180 || lng > 180) {
      setManualError("Longitude must be between -180 and 180.");
      return;
    }

    const currentLocs = selectedLocations;
    const newLocation: BoreholeLocation = {
      id: `bh-${Date.now()}`,
      latitude: lat,
      longitude: lng,
      label: `BH-${currentLocs.length + 1}`,
    };

    const updated = [...currentLocs, newLocation];
    onChange(updated);

    // Pan map to the newly added coordinate
    if (mapRef.current) {
      mapRef.current.easeTo({
        center: [lng, lat],
        zoom: 15,
        essential: true,
      });
    }

    // Reset inputs
    setManualLat("");
    setManualLng("");
    setManualError(null);
  };

  // Remove a specific location
  const handleRemoveLocation = (id: string) => {
    const updated = selectedLocations.filter((loc) => loc.id !== id);
    const reindexed = updated.map((loc, idx) => ({
      ...loc,
      label: `BH-${idx + 1}`,
    }));
    onChange(reindexed);
  };

  // Clear all markers
  const handleClearAll = () => {
    onChange([]);
  };

  return (
    <div className="flex flex-col gap-6">
      {mapError ? (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-6 flex flex-col items-center justify-center text-center gap-3">
          <AlertTriangle className="w-10 h-10 text-red-500" />
          <h3 className="text-base font-semibold text-foreground">Map Error</h3>
          <p className="text-sm text-muted-foreground max-w-md">{mapError}</p>
        </div>
      ) : previewUrl ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Preview Column */}
          <div className="lg:col-span-2 flex flex-col h-[400px]">
            <div className="relative border border-gray-700 bg-muted/10 rounded-xl overflow-hidden flex flex-col items-center justify-center p-6 h-full group">
              <div className="relative max-w-full max-h-[280px] border border-gray-700 rounded-lg overflow-hidden shadow-md">
                <img
                  src={previewUrl}
                  alt="Borehole Map Preview"
                  className="object-contain max-h-[240px] w-full"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="bg-red-500 hover:bg-red-600 text-white p-2.5 rounded-full transition-transform hover:scale-105 shadow-lg flex items-center justify-center cursor-pointer"
                    title="Remove and Re-capture Map"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="mt-4 flex flex-col items-center text-center">
                <h3 className="text-sm font-semibold text-foreground mb-1">
                  {siteImage instanceof File ? siteImage.name : "Captured Borehole Location Map"}
                </h3>
                <p className="text-xs text-muted-foreground mb-3">
                  Image generated successfully and attached to form state.
                </p>
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="px-3 py-1.5 bg-muted hover:bg-muted/80 text-foreground text-xs font-semibold rounded-lg border border-gray-700 hover:border-gray-600 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> Re-capture Map
                </button>
              </div>
            </div>
          </div>

          {/* List Column (Read-only view) */}
          <div className="lg:col-span-1 flex flex-col border border-gray-700 rounded-xl bg-muted/5 p-4 h-[400px]">
            <div className="flex items-center justify-between pb-3 border-b border-gray-700 mb-3">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <span>Selected Locations</span>
                <span className="bg-blue-500/10 text-blue-500 text-xs px-2 py-0.5 rounded-full font-medium">
                  {selectedLocations.length}
                </span>
              </h3>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {selectedLocations.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-4">
                  <HelpCircle className="w-8 h-8 text-muted-foreground/60 mb-2" />
                  <p className="text-xs text-muted-foreground">No borehole markers placed yet.</p>
                </div>
              ) : (
                selectedLocations.map((location, idx) => (
                  <div
                    key={location.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-background border border-gray-700/60 transition-all text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 font-bold text-[10px]">
                        {location.label || `BH-${idx + 1}`}
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-[10px] text-muted-foreground">
                          Lat: <span className="font-mono text-foreground font-semibold">{location.latitude.toFixed(6)}</span>
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          Lng: <span className="font-mono text-foreground font-semibold">{location.longitude.toFixed(6)}</span>
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Locked warning banner */}
            <div className="mt-3 bg-blue-500/5 border border-blue-500/10 rounded-lg p-3 text-[10px] text-muted-foreground flex items-center gap-2">
              <HelpCircle className="w-3.5 h-3.5 text-blue-500 shrink-0" />
              <span>Map locked. Click "Re-capture Map" to edit borehole locations.</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Map Column */}
          <div className="lg:col-span-2 flex flex-col gap-2">
            <div className="relative border border-gray-700 rounded-xl overflow-hidden bg-muted/5 h-[400px]">
              {/* Map Container */}
              <div ref={mapContainerRef} className="w-full h-full" />

              {/* Instructions Overlay */}
              <div className="absolute top-3 left-3 right-3 bg-background/95 backdrop-blur-md border border-gray-700/80 px-3 py-2.5 rounded-lg z-[1] shadow-md flex items-center gap-2 pointer-events-none">
                <MapPin className="w-4 h-4 text-blue-500 shrink-0" />
                <span className="text-[11px] text-muted-foreground">
                  Click anywhere on the map to add a borehole. Click a marker directly (or list items) to delete.
                </span>
              </div>

              {/* Loading indicator */}
              {!isMapLoaded && (
                <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-[2] flex flex-col items-center justify-center gap-2 text-foreground">
                  <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                  <p className="text-sm font-medium">Initializing Map...</p>
                </div>
              )}

              {/* Capture Map Button */}
              {isMapLoaded && (
                <div className="absolute bottom-4 left-0 right-0 flex justify-center z-[1] px-4">
                  <button
                    type="button"
                    onClick={handleCapture}
                    disabled={isCapturing}
                    className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-4 py-2.5 rounded-lg shadow-lg flex items-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
                  >
                    {isCapturing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Capturing Map...
                      </>
                    ) : (
                      <>
                        <Camera className="w-4 h-4" /> Capture Map as Site Image
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* List Column */}
          <div className="lg:col-span-1 flex flex-col border border-gray-700 rounded-xl bg-muted/5 p-4 h-[400px]">
            <div className="flex items-center justify-between pb-2 border-b border-gray-700 mb-2">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <span>Selected Locations</span>
                <span className="bg-blue-500/10 text-blue-500 text-xs px-2 py-0.5 rounded-full font-medium">
                  {selectedLocations.length}
                </span>
              </h3>
              {selectedLocations.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="text-xs text-red-500 hover:text-red-400 font-medium transition-colors cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {/* Manual Entry Toggle Switch */}
            <div className="flex items-center justify-between pb-2 border-b border-gray-700/50 mb-2 text-[11px]">
              <span className="text-muted-foreground font-medium">Enter coordinates manually</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={isManualInput}
                  onChange={(e) => setIsManualInput(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="relative w-8 h-4 bg-gray-700 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>

            {/* Manual Entry Form */}
            {isManualInput && (
              <div className="mb-3 p-3 bg-background border border-gray-700 rounded-lg space-y-2.5 shrink-0 animate-in fade-in slide-in-from-top-1">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Latitude</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="-33.8688"
                      value={manualLat}
                      onChange={(e) => {
                        setManualLat(e.target.value);
                        setManualError(null);
                      }}
                      className="w-full p-2 bg-muted/20 border border-gray-700 rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder:text-muted-foreground/30 text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Longitude</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="151.2093"
                      value={manualLng}
                      onChange={(e) => {
                        setManualLng(e.target.value);
                        setManualError(null);
                      }}
                      className="w-full p-2 bg-muted/20 border border-gray-700 rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder:text-muted-foreground/30 text-foreground"
                    />
                  </div>
                </div>
                {manualError && (
                  <p className="text-[10px] text-red-500 font-semibold">{manualError}</p>
                )}
                <button
                  type="button"
                  onClick={handleAddManualLocation}
                  className="w-full py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded transition-colors cursor-pointer"
                >
                  Add Coordinate
                </button>
              </div>
            )}

            {/* List */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {selectedLocations.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-4">
                  <HelpCircle className="w-8 h-8 text-muted-foreground/60 mb-2" />
                  <p className="text-xs text-muted-foreground">No borehole markers placed yet.</p>
                  <p className="text-[10px] text-muted-foreground/80 mt-1">
                    Use the map to click or toggle manual entry above.
                  </p>
                </div>
              ) : (
                selectedLocations.map((location, idx) => (
                  <div
                    key={location.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-background border border-gray-700/60 hover:border-gray-600 transition-all text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 font-bold text-[10px]">
                        {location.label || `BH-${idx + 1}`}
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-[10px] text-muted-foreground">
                          Lat: <span className="font-mono text-foreground font-semibold">{location.latitude.toFixed(6)}</span>
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          Lng: <span className="font-mono text-foreground font-semibold">{location.longitude.toFixed(6)}</span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveLocation(location.id)}
                      className="text-muted-foreground hover:text-red-500 hover:bg-red-500/10 p-1.5 rounded-md transition-all cursor-pointer"
                      title="Remove borehole"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {errors?.site_image && (
        <p className="text-red-500 text-xs mt-1.5">{errors.site_image}</p>
      )}
    </div>
  );
}
