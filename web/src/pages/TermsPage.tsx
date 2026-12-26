import { Link } from 'react-router';
import { Facts } from '../components/Facts';
import { Page } from '../components/Page';
import { useTitle } from '../lib/use-title';

const ISSUES = 'https://github.com/Sahilgupta2175/Krikbuzz/issues';

// In plain words, and only what the product does. When something here changes, change the date too.
export function TermsPage() {
  useTitle('Terms and conditions');
  return (
    <Page>
      <h1 className="h1 mt-6">Terms and conditions</h1>
      <p className="soft mt-1">Last changed on 27 December 2026. By using Krikbuzz Live you agree to them.</p>
      <Facts
        facts={[
          ['What this is', 'A free demo. The matches are simulated: the teams, players and results are made up.'],
          ['Your account', 'Use your own email address and keep your password to yourself. What is done with your account counts as done by you. You can delete it at any time in the settings.'],
          ['Sign in with MyAuth', 'MyAuth is a service of its own, with rules of its own. It tells us your name and email address only after you allow it there.'],
          ['Predictions', 'A game for points. There is no money in it, no prize, and nothing to buy.'],
          ['Chat', 'Everybody can read what you write. Abuse, hate, threats, spam and the private details of other people are not allowed, and messages are checked before they appear.'],
          ['Answers by AI', 'The commentary, the summaries and the answers in Ask are written by software from the recorded balls. They can be wrong. The scorecard counts.'],
          ['When rules are broken', 'We may remove messages and accounts that break these terms, or that try to harm the service or other people.'],
          ['No promises', 'The service is given as it is. It can be slow, change or stop at any time. As far as the law allows, we are not liable for what follows from using it.'],
          [
            'Your data',
            <>
              What we keep, and for how long, is on the{' '}
              <Link to="/privacy" className="text">
                privacy page
              </Link>
              .
            </>,
          ],
          ['Changes', 'When these terms change, the date at the top changes too.'],
          [
            'Questions',
            <>
              Ask them{' '}
              <a href={ISSUES} className="text">
                on GitHub
              </a>
              . Everybody can read them there, so leave out private details.
            </>,
          ],
        ]}
      />
    </Page>
  );
}
