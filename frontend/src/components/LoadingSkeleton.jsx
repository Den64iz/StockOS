export default function LoadingSkeleton({ rows = 5, columns = 6 }) {
  return (
    <div className="w-full space-y-2">
      {/* Header row */}
      <div className="flex gap-4 px-4 py-3">
        {Array.from({ length: columns }).map((_, i) => (
          <div
            key={`h-${i}`}
            className="h-3 rounded bg-surface3 animate-pulse"
            style={{ flex: i === 0 ? 2 : 1 }}
          />
        ))}
      </div>

      {/* Data rows */}
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div
          key={rowIdx}
          className="flex gap-4 px-4 py-3 rounded-lg bg-surface2/50"
        >
          {Array.from({ length: columns }).map((_, colIdx) => (
            <div
              key={colIdx}
              className="h-3 rounded bg-surface3 animate-pulse"
              style={{
                flex: colIdx === 0 ? 2 : 1,
                animationDelay: `${(rowIdx * columns + colIdx) * 50}ms`,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
