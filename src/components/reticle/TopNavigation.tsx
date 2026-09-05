import { Menu, Target, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

const NAV_ITEMS = [
  { label: 'Define', path: '/define' },
  { label: 'References', path: '/evidence' },
  { label: 'Project needs', path: '/requirements' },
  { label: 'Readiness', path: '/readiness' },
];

export default function TopNavigation() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const isActive = (path: string) =>
    path === '/define'
      ? location.pathname === path
      : location.pathname === path || location.pathname.startsWith(`${path}/`);

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="reticle-container flex min-h-[4.5rem] items-center justify-between gap-6">
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2 text-2xl font-semibold tracking-tight text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
          onClick={() => setMenuOpen(false)}
        >
          <Target size={24} strokeWidth={1.8} aria-hidden="true" />
          <span>Reticle</span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`border-b-2 py-5 text-sm font-semibold tracking-wide transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 ${
                isActive(item.path)
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:border-primary/30 hover:text-primary'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <button
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="reticle-mobile-navigation"
          className="rounded border border-border p-2 text-primary md:hidden"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>
      {menuOpen && (
        <nav
          id="reticle-mobile-navigation"
          aria-label="Mobile primary navigation"
          className="reticle-container flex flex-col gap-1 border-t border-border py-3 md:hidden"
        >
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setMenuOpen(false)}
              className={`rounded px-3 py-3 text-sm font-semibold ${
                isActive(item.path) ? 'bg-muted text-primary' : 'text-muted-foreground'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
