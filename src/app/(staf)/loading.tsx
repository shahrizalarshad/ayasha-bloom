export default function StaffLoading() {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <div className="h-3 w-20 rounded-full bg-line" />
        <div className="h-9 w-56 rounded-xl bg-line" />
      </div>
      <div className="grid grid-cols-3 gap-3 lg:grid-cols-4">
        <div className="h-20 rounded-2xl bg-line-soft" />
        <div className="h-20 rounded-2xl bg-line-soft" />
        <div className="h-20 rounded-2xl bg-line-soft" />
        <div className="hidden h-20 rounded-2xl bg-line-soft lg:block" />
      </div>
      <div className="space-y-2.5 rounded-2xl border border-line bg-surface p-4">
        <div className="h-12 rounded-xl bg-line-soft" />
        <div className="h-12 rounded-xl bg-line-soft" />
        <div className="h-12 rounded-xl bg-line-soft" />
      </div>
    </div>
  );
}
