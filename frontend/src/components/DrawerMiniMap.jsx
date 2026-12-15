import { useEffect, useRef } from 'react';

export default function DrawerMiniMap({ lat, lng, label }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    const L = window.L;
    if (!L || !containerRef.current || typeof lat !== 'number' || typeof lng !== 'number') {
      return;
    }

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 14,
      zoomControl: true,
      attributionControl: false,
    });
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);

    L.marker([lat, lng])
      .addTo(map)
      .bindPopup(`<strong>${label}</strong>`)
      .openPopup();

    // Fix Leaflet tile rendering inside slide-over animations
    const timer = setTimeout(() => map.invalidateSize(), 150);

    return () => {
      clearTimeout(timer);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [lat, lng, label]);

  return <div ref={containerRef} className="drawer-mini-map" />;
}
