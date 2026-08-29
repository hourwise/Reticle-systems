import { Link } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';

export default function Home() {
  const { user } = useAuthStore();

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-12">
      <div className="max-w-3xl text-center space-y-8">
        <p className="text-xs text-muted-foreground tracking-widest">RETICLE PHOENIX</p>
        <h1 className="text-4xl md:text-5xl font-bold hal-text tracking-widest">
          DEFINE BEFORE YOU BUILD.
        </h1>
        <p className="text-xl text-muted-foreground">TURN AN IDEA INTO A PRECISE TARGET.</p>

        <div className="space-y-4 text-lg">
          <p className="text-foreground">Project definition, compiled deterministically.</p>
          <p className="text-muted-foreground text-base max-w-2xl mx-auto">
            Reticle turns incomplete ideas, requirements, visual references, constraints, and
            decisions into an implementation-ready ProjectSpec before the first line of code.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-center pt-8">
          <Link to="/define" className="hal-button">
            [ DEFINE A PROJECT ]
          </Link>
          {user ? (
            <Link to="/dashboard" className="hal-button">
              [ LEGACY AUDIT DASHBOARD ]
            </Link>
          ) : (
            <Link to="/auth" className="hal-button">
              [ SIGN IN FOR LEGACY AUDITS ]
            </Link>
          )}
        </div>

        <div className="pt-12 border-t border-border space-y-4 text-sm text-muted-foreground">
          <p>THE DEFINITION LOOP:</p>
          <ul className="space-y-2 text-left max-w-lg mx-auto">
            <li>▪ Capture the idea and ask only relevant profile questions.</li>
            <li>▪ Keep user decisions separate from evidence and recommendations.</li>
            <li>▪ Resolve technology choices with deterministic explanations.</li>
            <li>▪ Lint readiness and export the canonical ProjectSpec.</li>
          </ul>
        </div>

        <div className="pt-8 text-xs text-muted-foreground border-t border-border">
          <p>
            Reticle is a project-definition tool. It does not replace a developer, coding agent,
            professional security review, legal advice, or compliance assessment.
          </p>
        </div>
      </div>
    </div>
  );
}
