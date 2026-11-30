import type { Metadata } from 'next';
import Fan from '@/components/Fan';
import Session from '@/components/Session';
import Snowflake from '@/components/Snowflake';

export const metadata: Metadata = {
  title: 'Kamisato Ayaka — English dictation from any YouTube video',
  description:
    'Loop a caption segment as many times as you need, type what you hear, then check it against the transcript.',
};

export default function KamisatoAyaka() {
  return (
    <main className="shell">
      <header className="masthead">
        <div className="brand">
          <h1 className="wordmark">
            <a className="wordmark-link" href="/kamisato-ayaka/" aria-label="Kamisato Ayaka — start over">
              <Snowflake className="mark-icon mark-flake" />
              Kamisato <span>Ayaka</span>
            </a>
          </h1>
          <p className="eyebrow" aria-hidden="true">
            <Fan className="mark-icon mark-fan" />
          </p>
        </div>
        <p className="masthead-note">
          Kono nodoka-na jikan ga motto fueru to ureshii no desu ga… Fufu, watakushi tte yokubari desu ne.
        </p>
      </header>
      <Session />
    </main>
  );
}
