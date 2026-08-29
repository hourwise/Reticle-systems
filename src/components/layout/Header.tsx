import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { LogOut, LayoutDashboard, Search, User, Menu, X, Compass } from 'lucide-react';
import { useState, useCallback } from 'react';

export default function Header() {
  const { user, logOut } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogOut = useCallback(async () => {
    await logOut();
    navigate('/');
  }, [logOut, navigate]);

  const isActive = (path: string) => location.pathname === path;

  return (
    <header className="border-b border-border bg-background/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
        {/* Logo */}
        <Link
          to="/"
          className="text-sm hal-text tracking-widest text-foreground hover:text-muted-foreground transition-colors"
        >
          RETICLE SYSTEMS
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-1">
          <Link
            to="/define"
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs tracking-wider transition-colors ${
              isActive('/define')
                ? 'text-foreground border-b-2 border-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Compass size={12} />
            DEFINE
          </Link>
          {user && (
            <>
              <Link
                to="/dashboard"
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs tracking-wider transition-colors ${
                  isActive('/dashboard')
                    ? 'text-foreground border-b-2 border-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <LayoutDashboard size={12} />
                DASHBOARD
              </Link>
              <Link
                to="/intake"
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs tracking-wider transition-colors ${
                  isActive('/intake')
                    ? 'text-foreground border-b-2 border-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Search size={12} />
                NEW SCAN
              </Link>
            </>
          )}
        </nav>

        {/* User area */}
        <div className="flex items-center gap-3">
          {user ? (
            <>
              {/* User info (desktop) */}
              <span className="hidden md:flex items-center gap-1.5 text-xs text-muted-foreground">
                <User size={12} />
                {user.email}
              </span>
              {/* Logout (desktop) */}
              <button
                onClick={handleLogOut}
                className="hidden md:flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors tracking-wider"
              >
                <LogOut size={12} />
                SIGN OUT
              </button>
              {/* Mobile menu button */}
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="md:hidden text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Toggle menu"
              >
                {menuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </>
          ) : (
            <Link to="/auth" className="hal-button text-xs py-2 px-4">
              [ SIGN IN ]
            </Link>
          )}
        </div>
      </div>

      {/* Mobile nav */}
      {menuOpen && (
        <nav className="md:hidden border-t border-border px-4 py-3 space-y-2 animate-in slide-in-from-top-2">
          <Link
            to="/define"
            onClick={() => setMenuOpen(false)}
            className="flex items-center gap-2 px-3 py-2 text-sm tracking-wider text-muted-foreground hover:text-foreground transition-colors"
          >
            <Compass size={14} />
            DEFINE
          </Link>
          {user && (
            <>
              <Link
                to="/dashboard"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 px-3 py-2 text-sm tracking-wider text-muted-foreground hover:text-foreground transition-colors"
              >
                <LayoutDashboard size={14} />
                DASHBOARD
              </Link>
              <Link
                to="/intake"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 px-3 py-2 text-sm tracking-wider text-muted-foreground hover:text-foreground transition-colors"
              >
                <Search size={14} />
                NEW SCAN
              </Link>
              <div className="pt-2 border-t border-border">
                <p className="px-3 text-xs text-muted-foreground">{user.email}</p>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    handleLogOut();
                  }}
                  className="flex items-center gap-2 px-3 py-2 text-sm tracking-wider text-muted-foreground hover:text-foreground transition-colors w-full"
                >
                  <LogOut size={14} />
                  SIGN OUT
                </button>
              </div>
            </>
          )}
        </nav>
      )}
    </header>
  );
}
