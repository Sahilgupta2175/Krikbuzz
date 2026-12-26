import { Link } from 'react-router';
import { Facts } from '../components/Facts';
import { Page } from '../components/Page';
import { useTitle } from '../lib/use-title';

export function HelpPage() {
  useTitle('Help');
  return (
    <Page>
      <h1 className="h1 mt-6">Help</h1>
      <p className="soft mt-1">Logging in, your account, and what to do when something is broken.</p>
      <Facts
        facts={[
          ['Do I need an account?', 'Only to predict and to chat. The score, the overs and Ask are open to everyone.'],
          ['How do I sign in with MyAuth?', 'Press "Sign in with MyAuth" on the log in page, sign in there, and allow Krikbuzz to see your name and email address. You come back logged in. If you are new, that makes your account here.'],
          ['I already have an account with a password', 'If MyAuth has the same email address, we ask for that password once and connect the two. After that both ways open the same account.'],
          [
            'The sign-in with MyAuth did not finish',
            <>
              Start again and stay in the same tab. After a quiet time MyAuth can need up to a minute to wake up. If it still fails, look at{' '}
              <a href="https://myauth-sg.vercel.app/status" className="text">
                its status
              </a>
              .
            </>,
          ],
          ['I forgot my password', 'We cannot reset it yet. If you connected MyAuth, sign in with that. Otherwise make a new account with another email address.'],
          [
            'How do I delete my account?',
            <>
              At the end of the{' '}
              <Link to="/settings" className="text">
                settings
              </Link>
              . Your predictions and messages go with it, at once.
            </>,
          ],
          [
            'Something is broken',
            <>
              The{' '}
              <Link to="/status" className="text">
                status page
              </Link>{' '}
              shows what works right now. If it says that all is well,{' '}
              <a href="https://github.com/Sahilgupta2175/Krikbuzz/issues" className="text">
                tell us on GitHub
              </a>
              , without private details.
            </>,
          ],
        ]}
      />
    </Page>
  );
}
