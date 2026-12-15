const STAGES = ['All', 'Applied', 'OA', 'Interview', 'Offer', 'Rejected'];

export default function FilterBar({ status, search, onStatusChange, onSearchChange }) {
  return (
    <div className="filter-bar">
      <div className="pill-group">
        {STAGES.map((stage) => (
          <button
            key={stage}
            type="button"
            className={`pill ${status === stage ? 'active' : ''}`}
            onClick={() => onStatusChange(stage)}
          >
            {stage}
          </button>
        ))}
      </div>
      <input
        type="search"
        className="search-input"
        placeholder="Search company, role, or location..."
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
      />
    </div>
  );
}
