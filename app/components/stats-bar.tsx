export default function StatsBar() {
  const stats = [
    { value: '18,000+', label: 'Photographs' },
    { value: '240+', label: 'Collections' },
    { value: '52', label: 'Countries' },
    { value: '8 formats', label: 'Print Sizes' },
  ];

  return (
    <div className="bg-secondary border-y border-border">
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map(({ value, label }) => (
          <div key={label} className="text-center">
            <p className="font-playfair text-2xl sm:text-3xl font-bold">{value}</p>
            <p className="text-xs text-muted-foreground mt-0.5 uppercase tracking-widest">{label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
