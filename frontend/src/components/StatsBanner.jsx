export default function StatsBanner({ stats, applications }) {
  const total = stats?.Total ?? 0;
  const offers = stats?.Offer ?? 0;
  const interviews = (stats?.OA ?? 0) + (stats?.Interview ?? 0);
  const conversionRate = total > 0 ? Math.round((offers / total) * 100) : 0;

  const maxComp = applications.reduce(
    (max, item) => (item.compensation > max ? item.compensation : max),
    0
  );

  const cards = [
    { label: 'Total Applications', value: total, accent: '#2563eb' },
    { label: 'In Assessment / Interview', value: interviews, accent: '#d97706' },
    { label: 'Offers Secured', value: offers, accent: '#16a34a' },
    { label: 'Offer Conversion', value: `${conversionRate}%`, accent: '#7c3aed' },
    {
      label: 'Peak Compensation',
      value: maxComp > 0 ? `₹${maxComp.toLocaleString()}` : '—',
      accent: '#0891b2',
    },
  ];

  return (
    <section className="stats-grid">
      {cards.map((card) => (
        <div
          key={card.label}
          className="stat-card"
          style={{ borderTop: `3px solid ${card.accent}` }}
        >
          <span className="stat-label">{card.label}</span>
          <span className="stat-value">{card.value}</span>
        </div>
      ))}
    </section>
  );
}
