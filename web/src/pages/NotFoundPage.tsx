import { Link } from 'react-router';
import { Page } from '../components/Page';
import { RestingBall } from '../features/ball/RestingBall';
import { useTitle } from '../lib/use-title';

export function NotFoundPage() {
  useTitle('Page not found');
  return (
    <Page>
      <section className="panel mt-4 min-h-[300px]">
        <p aria-hidden="true" className="score">
          0/1
        </p>
        <h1 className="h2 mt-3">This page went for a duck.</h1>
        <p className="mt-1">The address is wrong, or the page has moved.</p>
        <Link to="/" className="btn solid mt-5">
          Back to the start
        </Link>
        <RestingBall />
      </section>
    </Page>
  );
}
