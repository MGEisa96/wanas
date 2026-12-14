export function PageSkeleton({ label = "…" }: { label?: string }) {
  return (
    <div
      className="mx-auto max-w-3xl animate-pulse px-4 py-20 text-center sm:py-24"
      aria-busy="true"
      aria-label={label}
    >
      <div className="mx-auto h-4 w-32 rounded bg-chip" />
      <div className="mx-auto mt-4 h-10 w-48 rounded-xl bg-chip" />
      <div className="mx-auto mt-8 h-48 max-w-md rounded-3xl bg-chip" />
    </div>
  );
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-5 md:grid-cols-3 lg:grid-cols-4"
      aria-busy="true"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="aspect-[4/5] animate-pulse rounded-[1.5rem] bg-chip"
        />
      ))}
    </div>
  );
}
