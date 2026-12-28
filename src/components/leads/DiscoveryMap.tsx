"use client";

import { useEffect, useRef } from "react";
import maplibregl, { type Map, type Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { DiscoveredBusiness, DiscoveryRegion } from "@/types";

export function DiscoveryMap({ region, businesses, selectedId, onSelect }: { region: DiscoveryRegion | null; businesses: DiscoveredBusiness[]; selectedId?: string; onSelect: (id: string) => void }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Map | null>(null);
  const markersRef = useRef<Marker[]>([]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    mapRef.current = new maplibregl.Map({
      container: containerRef.current,
      style: { version: 8, sources: { osm: { type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, attribution: "© OpenStreetMap contributors" } }, layers: [{ id: "osm", type: "raster", source: "osm" }] },
      center: [region?.lon || 78.9629, region?.lat || 20.5937],
      zoom: region ? 11 : 4,
    });
    mapRef.current.addControl(new maplibregl.NavigationControl(), "top-right");
    return () => { mapRef.current?.remove(); mapRef.current = null; };
  }, [region]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (region) {
      map.flyTo({ center: [region.lon, region.lat], zoom: region.radiusKm ? 12 : 11, essential: true });
    }
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = businesses.map((business) => {
      const marker = new maplibregl.Marker({ color: business.id === selectedId ? "#7c3aed" : "#2563eb" })
        .setLngLat([business.longitude, business.latitude])
        .setPopup(new maplibregl.Popup({ offset: 18 }).setHTML(`<strong>${business.businessName.replace(/[<>]/g, "")}</strong><br/><span>${business.businessCategory.replace(/[<>]/g, "")}</span>`))
        .addTo(map);
      marker.getElement().addEventListener("click", () => onSelect(business.id));
      return marker;
    });
  }, [businesses, region, selectedId, onSelect]);

  return <div ref={containerRef} className="h-[320px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100" aria-label="OpenStreetMap business discovery map" />;
}
