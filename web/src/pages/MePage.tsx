import { Link } from 'react-router';
import { EmptyState } from '../components/EmptyState';
import { Page } from '../components/Page';
import { Results } from '../features/predict/Results';
import { loadLastMatchId } from '../lib/offline-snapshot';
import { useMyPredictions } from '../lib/queries';
import { loginUrl } from '../lib/redirect';
import { useTitle } from '../lib/use-title';
import { plural } from '../lib/words';
import { useAuth } from '../stores/auth';

function LastMatch({ id }: { id: string }) {
  const { data: mine } = useMyPredictions(id);
  return (
    <Page>
      <h1 className="h1 mt-6">Your predictions</h1>
      {mine && <p className="soft num">{plural(mine.total_points, 'point')} in your last match</p>}
      <div className="mt-5">
        <Results matchId={id} />
      </div>
    </Page>
  );
}

export function MePage() {
  const user = useAuth((s) => s.user);
  const last = loadLastMatchId();
  useTitle('Your predictions');
  if (user && last) return <LastMatch id={last} />;
  return (
    <Page>
      <h1 className="h1 mt-6">Your predictions</h1>
      {user ? (
        <EmptyState
          title="Nothing here yet."
          hint="Open a match and say how many runs the next over will bring. Your results come here."
          action={
            <Link to="/" className="btn solid">
              All matches
            </Link>
          }
        />
      ) : (
        <EmptyState
          title="Log in to see your predictions."
          hint="They are kept with your account."
          action={
            <Link to={loginUrl('/me')} className="btn solid">
              Log in
            </Link>
          }
        />
      )}
    </Page>
  );
}
