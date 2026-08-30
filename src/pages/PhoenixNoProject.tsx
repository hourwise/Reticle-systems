import { Link } from 'react-router-dom';
import AppShell from '@components/reticle/AppShell';

interface PhoenixNoProjectProps {
  title: string;
  description: string;
}

export default function PhoenixNoProject({ title, description }: PhoenixNoProjectProps) {
  return (
    <AppShell>
      <div className="reticle-container flex min-h-[32rem] flex-col items-center justify-center py-16 text-center">
        <p className="reticle-label">No local ProjectSpec loaded</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-primary">{title}</h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">{description}</p>
        <Link to="/define" className="reticle-primary-action mt-8">
          Define a project
        </Link>
      </div>
    </AppShell>
  );
}
