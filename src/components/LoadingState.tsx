export function LoadingState() {
  return (
    <main className="loading-shell" aria-live="polite">
      <div className="loading-brand">
        <span className="brand__mark" aria-hidden>
          <span />
        </span>
        <strong>NimbusCast</strong>
      </div>
      <div className="loading-grid">
        {Array.from({ length: 9 }).map((_, index) => (
          <span key={index} className="skeleton-card" />
        ))}
      </div>
      <p>Gathering current conditions, radar, air quality, and alerts...</p>
    </main>
  )
}
