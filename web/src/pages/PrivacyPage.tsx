import { Link } from 'react-router';
import { Page } from '../components/Page';
import { useTitle } from '../lib/use-title';

// Facts, not promises: when something here changes in the server, change it here too (docs/07 section 9).
const FACTS: [title: string, text: string][] = [
  ['Your account', 'Your email address, your name, and your password in a form that cannot be turned back into it. Your name is shown beside your messages and on the leaderboard. Your email address is shown to nobody.'],
  ['Your predictions', 'Kept with your account, because the leaderboard counts them.'],
  ['Your messages', 'Everybody who follows the match can read them. They are deleted after 48 hours.'],
  ['Your questions', 'Answered and not kept. Neither a question nor a message is ever stored with your address on the internet.'],
  ['The AI service', 'When it is switched on, the text of a message or a question goes to an outside AI service, to check it or to word the answer. Your name and your email address are not sent along.'],
  ['Wicket alerts', 'If you switch them on, we keep the address your browser gives us for one hour. The maker of your browser delivers the alerts.'],
  ['Asking by voice', 'Your browser turns speech into text, and may use a service of its maker for that. We never receive the sound.'],
  ['This device', 'It keeps your login, your settings and the last scorecards, so the page also opens without a network. There are no advertising or tracking cookies.'],
];

export function PrivacyPage() {
  useTitle('Privacy');
  return (
    <Page>
      <h1 className="h1 mt-6">Privacy</h1>
      <p className="soft mt-1">What Krikbuzz Live keeps about you, and for how long.</p>
      <dl className="card lines mt-4 py-1">
        {FACTS.map(([title, text]) => (
          <div key={title} className="py-3">
            <dt className="h3">{title}</dt>
            <dd className="soft">{text}</dd>
          </div>
        ))}
        <div className="py-3">
          <dt className="h3">Delete your account</dt>
          <dd className="soft">
            You can do it yourself, at the end of the{' '}
            <Link to="/settings" className="text">
              settings
            </Link>
            . Your predictions and messages go with it, at once.
          </dd>
        </div>
      </dl>
    </Page>
  );
}
