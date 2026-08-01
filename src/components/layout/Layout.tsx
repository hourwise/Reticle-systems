import { Outlet } from 'react-router-dom';
import Header from './Header';

export default function Layout() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      {/* Footer */}
      <footer className="border-t border-border py-6 px-4 text-center">
        <p className="text-xs text-muted-foreground tracking-wider">
          RETICLE SYSTEMS &mdash; O.D.I.N. OPTICAL DIAGNOSTIC &amp; INSPECTION NETWORK
        </p>
        <p className="text-[10px] text-muted-foreground/60 mt-1">
          Automated risk assessment and remediation guidance. Not a substitute for professional
          penetration testing, legal advice, or compliance review.
        </p>
      </footer>
    </div>
  );
}
