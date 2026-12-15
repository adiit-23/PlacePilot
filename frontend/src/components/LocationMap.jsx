import { useEffect, useRef } from 'react';

const STAGE_COLORS = {
  Applied: '#3b82f6',
  OA: '#8b5cf6',
  Interview: '#f59e0b',
  Offer: '#10b981',
  Rejected: '#ef4444',
};

export default function LocationsMap({ applications, onSelectApp }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  const pinnedApps = applications.filter(
    (app) =>
      typeof app.coordinates?.lat === 'number' &&
      typeof app.coordinates?.lng === 'number'
  );

  useEffect(() => {
    const L = window.L;
    if (!L || !mapContainerRef.current) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const center = pinnedApps[0]
      ? [pinnedApps[0].coordinates.lat, pinnedApps[0].coordinates.lng]
      : [12.9716, 77.5946]; // Bengaluru default

    const map = L.map(mapContainerRef.current).setView(
      center,
      pinnedApps.length > 1 ? 5 : 11
    );
    mapInstanceRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const bounds = [];

    pinnedApps.forEach((app) => {
      const pos = [app.coordinates.lat, app.coordinates.lng];
      bounds.push(pos);

      const marker = L.circleMarker(pos, {
        radius: 9,
        fillColor: STAGE_COLORS[app.status] || '#2563eb',
        color: '#ffffff',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.95,
      }).addTo(map);

      marker.bindPopup(
        `<strong>${app.company}</strong><br/>${app.role} (${app.status})<br/><small>${app.location}</small>`
      );

      marker.on('click', () => onSelectApp?.(app));
    });

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [40, 40] });
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [pinnedApps, onSelectApp]);

  return (
    <section className="map-section">
      <div className="map-meta">
        <span>
          Showing <strong>{pinnedApps.length}</strong> geocoded office locations
          on the map via OpenStreetMap (pick a dropdown suggestion when adding an
          application to pin it)
        </span>
      </div>
      <div ref={mapContainerRef} className="gmap-canvas" />
    </section>
  );
}
