const STATS = [
  { value: "120+", label: "Aktif acente" },
  { value: "48.000+", label: "Yönetilen poliçe" },
  { value: "4.9 / 5", label: "Müşteri memnuniyeti" },
  { value: "5 dk", label: "Kurulum süresi" },
  { value: "14 gün", label: "Ücretsiz deneme" },
];

export function LandingStats() {
  return (
    <section className="px-5 lg:px-8 py-12 lg:py-16">
      <div className="mx-auto max-w-7xl grid grid-cols-2 gap-y-8 md:grid-cols-3 lg:grid-cols-5">
        {STATS.map((stat, i) => (
          <div
            key={stat.label}
            className={`px-2 lg:px-8 lg:border-l lg:border-stone-200 ${
              i === 0 ? "lg:border-l-0 lg:pl-0" : ""
            }`}
          >
            <div className="text-3xl lg:text-4xl font-semibold tracking-tight text-stone-950">
              {stat.value}
            </div>
            <div className="mt-2 text-sm text-stone-500">{stat.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
