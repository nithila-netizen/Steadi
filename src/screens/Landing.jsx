import { useMemo } from 'react';
import Icon from '../components/Icon.jsx';
import { BandChart } from '../components/Viz.jsx';
import Chip from '../components/Chip.jsx';
import FeatureArt from '../components/FeatureArt.jsx';
import { buildDemoCheckins } from '../core/demo.js';
import FunctionTwin from '../core/twin.js';
import { useStore, CLOUD_ENABLED } from '../store.jsx';

const FEATURES = [
  { art: 'twin', title: 'See what’s changing', text: 'Your walk, balance, tapping, and symptom ratings, combined into one score that starts at 100 at your first check-in. Compared only with you, never with other people.' },
  { art: 'page', title: 'Share it in one page', text: 'What changed and the questions you want to ask, ready to print or send to your oncologist.' },
  { art: 'spots', title: 'Add your scans, if you like', text: 'Paste or photograph a radiology report. A size only appears if it’s written in the report, and two doctors’ reads can sit side by side.' },
];

const CLOCK = [
  { at: '0:00', s: 20, title: 'Three questions', text: 'Numbness, tingling, and pain in your feet and hands, 0 to 10. Any falls.' },
  { at: '0:20', s: 30, title: 'Walk', text: 'Phone in your pocket. Walk the way you normally do.' },
  { at: '0:50', s: 20, title: 'Stand still', text: 'A 20-second optional balance test, eyes open.' },
  { at: '1:10', s: 20, title: 'Tap, each hand', text: 'Two circles, back and forth, 10 seconds a hand.' },
];

export default function Landing({ go }) {
  const { startDemo } = useStore();
  const demo = useMemo(() => buildDemoCheckins(), []);
  const twin = useMemo(() => FunctionTwin.run(demo), [demo]);
  const last = twin[twin.length - 1];
  const signUp = () => go('signup');
  const demoPatient = () => { startDemo(); go('home'); };
  const startLabel = CLOUD_ENABLED ? 'Create an account' : 'Get started';
  return (
    <>
      <section className="ln-hero" aria-labelledby="sky-h">
        <div className="wrap wide ln-grid">
          <div>
            <h1 id="sky-h">Two minutes on your phone before every infusion.</h1>
            <p className="ln-lede">Some chemo drugs slowly change how you walk, balance, and use your hands. A short check-in each cycle shows what’s shifting, so you have something concrete to bring to your oncologist.</p>
            <div className="actions">
              <button type="button" className="btn primary" onClick={signUp}>{startLabel}</button>
              <button type="button" className="btn" onClick={demoPatient}><Icon name="play" size={16} /> Try the demo patient</button>
            </div>
            <p className="fine ln-for">Steadi, for people on chemotherapy.</p>
          </div>
          <figure className="ln-card">
            <div className="ln-card-top">
              <div className="who">
                <span className="mono">Demo patient, cycle 6</span>
                <span className="score-row"><span className="score">{Math.round(last.score)}</span><span className="muted">of 100, function score</span></span>
              </div>
              <Chip level="notable" />
            </div>
            <BandChart steps={twin} selected={twin.length - 1} />
            <figcaption className="fine">Six cycles of a fictional demo patient. 100 is how they were at their first check-in. Any gray point marks a model discrepancy, not a measured decline.</figcaption>
          </figure>
        </div>
      </section>

      <div className="wrap wide">
        <section className="ln-why" aria-labelledby="lw">
          <p className="ln-fig" aria-hidden="true">2 in 3</p>
          <div>
            <h2 id="lw">About 2 in 3 people have nerve side effects from chemotherapy in the first month after treatment.</h2>
            <p>It can show up as numbness, an unsteady walk, or hands that fumble with buttons. It’s usually checked with a quick question at the appointment. Between visits those changes are easy to miss, and gradual changes are hard to put into words on the spot.</p>
            <p className="fine">Source: Seretny et al., <a href="https://pubmed.ncbi.nlm.nih.gov/25261162/" target="_blank" rel="noreferrer"><i>Pain</i>, 2014</a>, a pooled review of published studies (68% within the first month).</p>
          </div>
        </section>

        <section className="ln-sec" aria-labelledby="ls1">
          <div className="ln-head"><h2 id="ls1">A check-in, start to finish</h2><p>Under two minutes. Your phone guides you through each part out loud. Skip anything that doesn’t feel safe.</p></div>
          <ol className="ln-bands">
            {CLOCK.map((st) => (
              <li className="ln-band" key={st.title}>
                <p className="at">{st.at}<small>{st.s} seconds</small></p>
                <h3>{st.title}</h3>
                <p>{st.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="ln-sec" aria-labelledby="ls2">
          <div className="ln-head"><h2 id="ls2">What’s inside</h2><p>Everything is measured against your own first check-in, not against other people.</p></div>
          <div className="ln-grid3">
            {FEATURES.map((f) => (
              <div className="ln-cell" key={f.title}>
                <FeatureArt kind={f.art} twin={twin} checkins={demo} />
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="ln-sec" aria-labelledby="ls3">
          <div className="ln-head"><h2 id="ls3">Where it stops</h2><p>Honest about limits.</p></div>
          <div className="ln-limits">
            <p>The phone measures how you walk, balance, and tap. Those can change from chemo side effects, and also from tiredness, anemia, pain, and plenty else. Only your care team can say why.</p>
            <p className="fine">Steadi is an early prototype, not a medical device, and it hasn’t been clinically validated. The tests follow a published smartphone study in people on chemotherapy (NeuroDetect, JMIR 2025). Explanations are written by Gemma 4, Google’s open AI model.</p>
          </div>
        </section>
      </div>

      <section className="ln-end" aria-labelledby="end-h">
        <div className="wrap wide">
          <div>
            <h2 id="end-h">Bring something concrete to your next appointment.</h2>
            <p className="ln-end-sub">Know what’s changing. Understand what it means.</p>
          </div>
          <div className="actions">
            <button type="button" className="btn primary" onClick={signUp}>{startLabel}</button>
            <button type="button" className="btn ghost" onClick={demoPatient}><Icon name="play" size={16} /> Try the demo patient</button>
          </div>
        </div>
      </section>
    </>
  );
}
