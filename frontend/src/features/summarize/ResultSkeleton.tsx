export function ResultSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Загрузка результата"
      className="rounded-2xl border border-line bg-surface px-4 py-5 sm:px-5 sm:py-6"
    >
      <div className="skeleton-line h-4 w-40" />
      <div className="mt-5 space-y-2">
        <div className="skeleton-line h-3 w-full" />
        <div className="skeleton-line h-3 w-11/12" />
        <div className="skeleton-line h-3 w-4/5" />
      </div>
      <div className="skeleton-line mt-8 h-4 w-24" />
      <div className="mt-4 space-y-3">
        <div className="skeleton-line h-10 w-full" />
        <div className="skeleton-line h-10 w-full" />
      </div>
    </div>
  )
}
