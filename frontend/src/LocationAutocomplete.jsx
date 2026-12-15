import { useEffect, useState } from 'react';

export default function LocationAutocomplete({
  value,
  onChange,
  onSelectPlace,
  placeholder = 'Office location or city (e.g. Bengaluru)',
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const query = value?.trim();
    if (!query || query.length < 3 || query.toLowerCase() === 'remote') {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(
            query
          )}`
        );
        const data = await res.json();
        setSuggestions(Array.isArray(data) ? data : []);
        setOpen(true);
      } catch {
        setSuggestions([]);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [value]);

  const handlePick = (item) => {
    const shortLabel = item.display_name.split(',').slice(0, 2).join(',').trim();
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
