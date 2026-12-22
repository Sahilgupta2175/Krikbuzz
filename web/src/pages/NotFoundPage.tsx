import { Link } from 'react-router';
import { EmptyState } from '../components/EmptyState';
import { Page } from '../components/Page';
import { useTitle } from '../lib/use-title';

export function NotFoundPage() {
  useTitle('Page not found');
  return (
    <Page>
      <main id="main" tabIndex={-1} className="py-8 outline-none">
        <h1 className="sr-only">Page not found</h1>
        <p aria-hidden="true" className="text-[clamp(90px,22vw,180px)] leading-none font-bold tracking-[-0.092em]">
          0<span className="mx-[.055em] font-normal text-red">/</span>1
        </p>
        <EmptyState
          title="This page went for a duck."
          hint="There is nothing at this address."
          action={
            <Link to="/" className="btn">
              Back to matches
            </Link>
          }
        />
      </main>
    </Page>
  );
}
