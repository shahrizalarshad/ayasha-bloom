export default function CatalogLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading">
      <div className="max-w-xl space-y-3">
        <div className="h-3 w-16 rounded-full bg-line" />
        <div className="h-11 w-4/5 rounded-xl bg-line" />
        <div className="h-4 w-2/3 rounded-lg bg-line-soft" />
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-2.5">
            <div className="aspect-[4/5] rounded-2xl bg-line-soft" />
            <div className="h-4 w-3/4 rounded bg-line-soft" />
            <div className="h-3.5 w-1/3 rounded bg-line-soft" />
          </div>
        ))}
      </div>
    </div>
  );
}
