import { Link } from 'react-router';
import { EmptyState } from '../components/EmptyState';

export function NotFoundPage() {
  return (
    <main id="main" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-8 md:px-6">
      <EmptyState
        title="This page went for a duck."
        hint="There is nothing at this address."
        action={
          <Link to="/" className="inline-flex min-h-11 items-center rounded-sm bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover">
            Back to matches
          </Link>
        }
      />
    </main>
  );
}
