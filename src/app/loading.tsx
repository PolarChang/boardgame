export default function Loading() {
  return (
    <main className="mx-auto max-w-7xl px-6 py-10 sm:px-8" aria-busy="true" aria-label="載入中">
      <div className="mb-6 h-8 w-44 animate-pulse rounded bg-grid-line/60" />
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="card-euro overflow-hidden rounded-sm">
            <div className="h-44 animate-pulse bg-parchment-dark" />
            <div className="space-y-2 p-4">
              <div className="h-4 w-3/4 animate-pulse rounded bg-grid-line/60" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-grid-line/40" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
