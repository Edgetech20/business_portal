/** White card with a heading, for dashboards and lists. */
export function Panel({ title, action, className = "", children }: { title: string; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={`flex min-w-0 flex-col overflow-clip rounded-media bg-canvas shadow-card ${className}`}>
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3">
        <h2 className="text-section text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
