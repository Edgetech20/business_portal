/** Full-width bar for screens without a sidebar. Same height and logo as inside a business. */
export function TopBar() {
  return (
    <header className="sticky top-0 z-20 flex h-17 items-center justify-between border-b border-line bg-canvas px-4 lg:px-7.5">
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-control bg-primary text-sm font-bold text-canvas" aria-hidden="true">JG</span>
        <p>
          <span className="block text-sm leading-5 font-semibold tracking-tight text-ink">Joy Guru</span>
          <span className="block text-xs text-ink-meta">Business Management</span>
        </p>
      </div>
      <form action="/logout" method="post"><button type="submit" className="flex h-9.5 items-center rounded-control border border-field px-4 text-sm font-medium text-ink-list transition-colors hover:bg-chrome">
        Log out
      </button></form>
    </header>
  );
}
