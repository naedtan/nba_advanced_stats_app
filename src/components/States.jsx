export function Notice({ title, children }) {
  return (
    <div className="max-w-xl border-l-4 border-leather bg-paper px-5 py-4">
      <p className="font-display text-xl font-bold">{title}</p>
      <p className="mt-1 text-muted">{children}</p>
    </div>
  )
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded bg-rule/60 ${className}`} />
}
