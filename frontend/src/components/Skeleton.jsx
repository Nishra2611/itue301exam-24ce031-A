export function StatCardsSkeleton({ count = 4 }) {
  return (
    <div className="stats-grid" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="stat-card">
          <div style={{ flex: 1 }}>
            <div className="skel" style={{ height: 11, width: '58%' }} />
            <div className="skel" style={{ height: 28, width: '40%', marginTop: 10 }} />
            <div className="skel" style={{ height: 10, width: '72%', marginTop: 10 }} />
          </div>
          <div className="skel" style={{ width: 36, height: 36 }} />
        </div>
      ))}
    </div>
  );
}

export function ParcelGridSkeleton({ count = 3, label = 'Loading your parcels…' }) {
  return (
    <div role="status" aria-live="polite">
      <p className="status-line">
        <span className="spinner" aria-hidden="true" />
        <span>{label}</span>
      </p>
      <div className="grid" aria-hidden="true">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="skel-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <div className="skel" style={{ height: 14, width: '48%' }} />
              <div className="skel" style={{ height: 20, width: 82, borderRadius: 999 }} />
            </div>
            <div className="skel" style={{ height: 24, width: '62%' }} />
            <div className="skel" style={{ height: 12, width: '75%' }} />
            <div className="skel" style={{ height: 34, width: '100%', marginTop: 6 }} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginTop: 6 }}>
              <div className="skel" style={{ height: 28 }} />
              <div className="skel" style={{ height: 28 }} />
              <div className="skel" style={{ height: 28 }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AgentDashboardSkeleton({ label = 'Loading agent data…' }) {
  return (
    <div role="status" aria-live="polite">
      <p className="status-line">
        <span className="spinner" aria-hidden="true" />
        <span>{label}</span>
      </p>
      <StatCardsSkeleton count={4} />
      <div className="panel" aria-hidden="true">
        <div className="skel" style={{ height: 20, width: 160, marginBottom: 16 }} />
        <div className="hubs-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skel-card" style={{ padding: '1rem' }}>
              <div className="skel" style={{ height: 16, width: '70%' }} />
              <div className="skel" style={{ height: 12, width: '48%' }} />
              <div className="skel" style={{ height: 24, width: '100%' }} />
            </div>
          ))}
        </div>
      </div>
      <div className="panel" aria-hidden="true">
        <div className="skel" style={{ height: 20, width: 180, marginBottom: 16 }} />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="skel" style={{ height: 42, width: '100%', marginBottom: 10 }} />
        ))}
      </div>
    </div>
  );
}

export function TrackingSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Looking up tracking details…</span>
      <div className="skel-card" style={{ padding: '1.8rem' }} aria-hidden="true">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div className="skel" style={{ height: 12, width: 110 }} />
            <div className="skel" style={{ height: 28, width: 240, marginTop: 10 }} />
          </div>
          <div className="skel" style={{ height: 42, width: 220 }} />
        </div>
        <div className="skel" style={{ height: 86, width: '100%', marginTop: 18 }} />
      </div>
    </div>
  );
}
