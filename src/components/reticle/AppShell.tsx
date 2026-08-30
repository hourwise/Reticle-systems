import { Link } from 'react-router-dom';
import TopNavigation from './TopNavigation';

interface AppShellProps {
  children: React.ReactNode;
}

export default function AppShell({ children }: AppShellProps) {
  return (
    <div className="reticle-app flex min-h-screen flex-col">
      <TopNavigation />
      <main className="flex-1">{children}</main>
      <footer className="mt-auto border-t border-border bg-background">
        <div className="reticle-container flex flex-col items-center justify-between gap-4 py-8 text-xs text-muted-foreground sm:flex-row">
          <span className="font-semibold tracking-wide text-primary">
            Reticle. Intelligent Precision.
          </span>
          <div className="flex items-center gap-5">
            <Link to="/define" className="hover:text-primary">
              Define
            </Link>
            <Link to="/readiness" className="hover:text-primary">
              Documentation
            </Link>
          </div>
          <span className="reticle-mono">No model required.</span>
        </div>
      </footer>
    </div>
  );
}
