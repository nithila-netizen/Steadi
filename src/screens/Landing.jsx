import { useMemo } from 'react';
import Icon from '../components/Icon.jsx';
import BodyScene, { BodyCrop } from '../components/BodyScene.jsx';
import Pose from '../components/Pose.jsx';
import { areasFor } from '../lib/bodyAreas.js';
import FeatureArt from '../components/FeatureArt.jsx';
import { buildDemoCheckins } from '../core/demo.js';
import FunctionTwin from '../core/twin.js';
import { useStore, CLOUD_ENABLED } from '../store.jsx';

const FEATURES = [
  { art: 'twin', title: 'See what’s changing', text: 'One score that starts at 100 at your first check-in. You’re compared only with yourself.' },
  { art: 'page', title: 'Share it in one page', text: 'What changed and the questions you want to ask, ready to print or send to your oncologist.' },
  { art: 'spots', title: 'Add your scans, if you like', text: 'Paste or photograph a radiology report to follow each spot. A size only appears if it’s written in the report.' },
];

const CLOCK = [
  { art: <BodyCrop area="feet" rating={6} />, title: 'A few questions', text: 'Numbness and pain, 0 to 10. Any falls.' },
  { art: <Pose kind="walk" />, title: 'Walk', text: '30 seconds, phone in your pocket.' },
  { art: <Pose kind="stand" />, title: 'Stand still', text: '20 seconds. Optional.' },
  { art: <Pose kind="tap" />, title: 'Tap', text: '10 seconds with each hand.' },
];

export default function Landing({ go }) {
  const { startDemo } = useStore();
  const demo = useMemo(() => buildDemoCheckins(), []);
  const twin = useMemo(() => FunctionTwin.run(demo), [demo]);
  return (
    <>
      <section className="sky-hero" aria-labelledby="sky-h">
        <div className="sky" aria-hidden="true">
          <span className="cloud c1" /><span className="cloud c2" /><span className="cloud c3" /><span className="cloud c4" />
          <span className="meadow" />
        </div>
        <div className="wrap wide sky-inner">
          <div className="sky-grid">
            <div>
              <h1 id="sky-h">Two minutes on your phone before every infusion.</h1>
              <p className="sky-lede">Some chemo drugs slowly change how you walk, balance, and use your hands. Those changes are easy to miss. A short check-in before each infusion shows what’s changing, so you know what to tell your doctor.</p>
              <div className="actions">
                <button type="button" className="btn sky-btn" onClick={() => go('signup')}>{CLOUD_ENABLED ? 'Create an account' : 'Get started'}</button>
                <button type="button" className="btn sky-ghost" onClick={() => { startDemo(); go('home'); }}><Icon name="play" size={16} /> Try the demo patient</button>
              </div>
            </div>
            <figure className="land-scene">
              <BodyScene areas={areasFor(demo)} />
              <figcaption>Example results from a made-up patient, six cycles in.</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <div className="wrap wide land-ed">
        <section className="land-why" aria-labelledby="lw">
          <h2 id="lw"><b>About 2 in 3</b> people have nerve side effects from chemotherapy in the first month after treatment.</h2>
          <p>It can show up as numbness, an unsteady walk, or hands that fumble with buttons. It’s usually checked with a quick question at the appointment, and gradual changes are hard to put into words on the spot.</p>
          <p className="fine">Source: Seretny et al., <a href="https://pubmed.ncbi.nlm.nih.gov/25261162/" target="_blank" rel="noreferrer"><i>Pain</i>, 2014</a>, a pooled review of published studies (68% within the first month).</p>
        </section>

        <section className="land-sec" aria-labelledby="ls1">
          <div className="land-head"><div><h2 id="ls1">A check-in, start to finish</h2></div><p>Under two minutes. Your phone talks you through it. Skip anything that doesn’t feel safe.</p></div>
          <ol className="land-route">
            {CLOCK.map((st) => (
              <li key={st.title}>
                {st.art}
                <h3>{st.title}</h3>
                <p>{st.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="land-sec" aria-labelledby="ls2">
          <div className="land-head"><div><h2 id="ls2">What’s inside</h2></div><p>Everything is measured against your own first check-in.</p></div>
          <div className="land-grid">
            {FEATURES.map((f, i) => (
              <div className="land-cell" key={f.title}>
                <FeatureArt kind={f.art} twin={twin} checkins={demo} />
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="land-sec" aria-labelledby="ls3">
          <div className="land-head"><div><h2 id="ls3">What it can’t do</h2></div></div>
          <div className="land-limits">
            <p>The phone measures how you walk, balance, and tap. Those can change from chemo side effects, and also from tiredness, anemia, pain, and plenty else. Only your care team can say why.</p>
            <p className="fine">Steadi is an early prototype, not a medical device, and it hasn’t been clinically validated. The tests follow a published smartphone study in people on chemotherapy (NeuroDetect, JMIR 2025). Explanations are written by Gemma 4, Google’s open AI model.</p>
          </div>
        </section>
      </div>
      <section className="sky-hero sky-end" aria-labelledby="end-h">
        <div className="sky" aria-hidden="true">
          <span className="cloud c1" /><span className="cloud c3" />
          <span className="meadow" />
        </div>
        <div className="wrap wide sky-inner">
          <h2 id="end-h">Bring something concrete to your next appointment.</h2>
          <div className="actions">
            <button type="button" className="btn sky-btn" onClick={() => go('signup')}>{CLOUD_ENABLED ? 'Create an account' : 'Get started'}</button>
            <button type="button" className="btn sky-ghost" onClick={() => { startDemo(); go('home'); }}><Icon name="play" size={16} /> Try the demo patient</button>
          </div>
        </div>
      </section>
    </>
  );
}
