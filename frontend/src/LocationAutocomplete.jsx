import { useEffect, useRef, useState } from 'react';

export default function LocationAutocomplete({
  value,
  onChange,
  onSelectPlace,
  placeholder = 'Office location or city (e.g. Bengaluru)',
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  // Label of the last picked place: picking sets the parent value to this
  // short label, which would otherwise re-trigger the search effect and
  // reopen the dropdown with suggestions for the just-picked text.
  const lastPickedRef = useRef(null);

  useEffect(() => {
    const query = value?.trim();
    if (!query || query.length < 3 || query.toLowerCase() === 'remote') {
      setSuggestions([]);
      return;
    }
    if (query === lastPickedRef.current) {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(
            query
          )}`,
          { signal: controller.signal }
        );
        const data = await res.json();
        // Ignore stale responses: only apply if this query is still current.
        if (value?.trim() !== query) return;
        setSuggestions(Array.isArray(data) ? data : []);
        setOpen(true);
      } catch (err) {
        // AbortError = superseded request; don't clear newer suggestions.
        if (err?.name === 'AbortError') return;
        setSuggestions([]);
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  const handlePick = (item) => {
    const shortLabel = item.display_name.split(',').slice(0, 2).join(',').trim();
    lastPickedRef.current = shortLabel;
    onSelectPlace?.({
      location: shortLabel,
      coordinates: {
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
      },
    });
    setSuggestions([]);
    setOpen(false);
  };

  return (
    <div className="autocomplete-wrap">
      <input
        name="location"
        type="text"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => suggestions.length > 0 && setOpen(true)}
      />
      {open && suggestions.length > 0 && (
        <ul className="autocomplete-list">
          {suggestions.map((item) => (
            <li key={item.place_id} onClick={() => handlePick(item)}>
              {item.display_name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
