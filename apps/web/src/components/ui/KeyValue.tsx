export function KeyValue({
  items,
}: {
  items: { label: string; value: React.ReactNode }[];
}) {
  return (
    <div className="psla-detail-grid">
      {items.map((item) => (
        <div key={item.label}>
          <span>{item.label}</span>
          <strong className="text-ink">{item.value}</strong>
        </div>
      ))}
    </div>
  );
}
