import React, { useMemo, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, RotateCcw } from 'lucide-react';

const DEFAULT_COORDS: [number, number] = [15.0441, 120.6976];

const createCustomPinIcon = () => {
  return L.divIcon({
    className: 'custom-map-pin',
    html: `
      <div style="position: relative; display: flex; flex-direction: column; align-items: center; cursor: grab;">
        <div style="
          width: 30px;
          height: 30px;
          background-color: var(--brand-solid);
          border: 2.5px solid var(--cta-fg);
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          box-shadow: 0 4px 10px rgba(0, 0, 0, 0.35);
          display: flex;
          align-items: center;
          justify-content: center;
        ">
          <div style="
            width: 9px;
            height: 9px;
            background-color: var(--cta-fg);
            border-radius: 50%;
            transform: rotate(45deg);
          "></div>
        </div>
      </div>
    `,
    iconSize: [30, 38],
    iconAnchor: [15, 36],
    popupAnchor: [0, -36],
  });
};

interface MapEventsProps {
  onLocationSelected: (lat: number, lng: number) => void;
}

const MapClickHandler: React.FC<MapEventsProps> = ({ onLocationSelected }) => {
  useMapEvents({
    click(e) {
      onLocationSelected(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6))
      );
    },
  });
  return null;
};

const ChangeView: React.FC<{ center: [number, number]; zoom?: number }> = ({ center, zoom = 15 }) => {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
    // Ensure Leaflet recalculates tile bounds when revealed inside an expandable container
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [center, zoom, map]);
  return null;
};

export interface PropertyMapPickerProps {
  latitude: number | null;
  longitude: number | null;
  onChange: (lat: number | null, lng: number | null) => void;
  propertyName?: string;
  zoom?: number;
  className?: string;
}

export const PropertyMapPicker: React.FC<PropertyMapPickerProps> = ({
  latitude,
  longitude,
  onChange,
  propertyName,
  zoom = 15,
  className = '',
}) => {
  const markerRef = useRef<L.Marker | null>(null);

  const hasCoords = latitude !== null && longitude !== null && !isNaN(latitude) && !isNaN(longitude);
  const position: [number, number] = useMemo(() => {
    if (hasCoords) {
      return [latitude!, longitude!];
    }
    return DEFAULT_COORDS;
  }, [hasCoords, latitude, longitude]);

  const customIcon = useMemo(() => createCustomPinIcon(), []);

  const eventHandlers = useMemo(
    () => ({
      dragend() {
        const marker = markerRef.current;
        if (marker != null) {
          const latLng = marker.getLatLng();
          onChange(
            Number(latLng.lat.toFixed(6)),
            Number(latLng.lng.toFixed(6))
          );
        }
      },
    }),
    [onChange]
  );

  const handleMapClick = (lat: number, lng: number) => {
    onChange(lat, lng);
  };

  const handleReset = () => {
    onChange(null, null);
  };

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 text-[var(--text-primary)]">
          <MapPin className="size-3.5 text-[var(--sage-text)] shrink-0" />
          <span className="font-medium">Pin</span>
          {hasCoords ? (
            <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
              {latitude?.toFixed(6)}, {longitude?.toFixed(6)}
            </span>
          ) : (
            <span className="text-[var(--text-muted)]">Click map or drag marker to place pin</span>
          )}
        </div>

        {hasCoords && (
          <button
            type="button"
            onClick={handleReset}
            className="px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-wash)] rounded flex items-center gap-1 transition-colors cursor-pointer"
          >
            <RotateCcw className="size-3" />
            <span>Reset</span>
          </button>
        )}
      </div>

      <div className="relative w-full h-52 sm:h-60 rounded-xl overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-subtle)]">
        <MapContainer
          center={position}
          zoom={hasCoords ? zoom : 13}
          scrollWheelZoom={false}
          className="w-full h-full z-10"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <ChangeView center={position} zoom={hasCoords ? zoom : 13} />
          <MapClickHandler onLocationSelected={handleMapClick} />

          <Marker
            draggable={true}
            eventHandlers={eventHandlers}
            position={position}
            ref={markerRef}
            icon={customIcon}
          >
            <Popup minWidth={140}>
              <div className="text-xs text-[var(--text-primary)] p-0.5">
                <strong className="block font-semibold">
                  {propertyName || 'Property Location'}
                </strong>
                <span className="text-[11px] font-mono text-[var(--text-secondary)] block mt-0.5 tabular-nums">
                  {position[0].toFixed(5)}, {position[1].toFixed(5)}
                </span>
              </div>
            </Popup>
          </Marker>
        </MapContainer>
      </div>
    </div>
  );
};
