import Icon from './Icon.jsx';
import { Rating, WalkPicture, SwayPicture, TapPicture } from './ChangePictures.jsx';

function AreaCard({ area, base, cur }) {
  const was = base.symptoms || {}, now = cur.symptoms || {};
  // The 0 to 10 picture already leads with the number, so don't print it twice.
  const rated = /^(Numbness|Pain) /.test(area.headline);
  return (
    <section className="area-card" id={`area-${area.id}`} tabIndex={-1} aria-labelledby={`area-${area.id}-h`}>
      <h3 id={`area-${area.id}-h`}>{area.title}{!rated && <span>{area.headline}</span>}</h3>
      {area.id === 'feet' && <>
        <Rating label="Numbness or tingling" first={was.feetNumb || 0} now={now.feetNumb || 0} />
        <Rating label="Burning or pain" first={was.feetPain || 0} now={now.feetPain || 0} />
      </>}
      {area.id === 'walking' && <WalkPicture base={base} cur={cur} />}
      {area.id === 'balance' && <SwayPicture base={base} cur={cur} />}
      {area.id === 'hands' && <>
        <Rating label="Numbness or tingling" first={was.handsNumb || 0} now={now.handsNumb || 0} />
        <TapPicture base={base} cur={cur} hand={area.hand} />
      </>}
      {area.also.length > 0 && <ul className="area-also">{area.also.map((t) => <li key={t}>{t}</li>)}</ul>}
    </section>
  );
}

/**
 * What changed, as one picture card per body area: larger changes first, then smaller ones.
 * wider: things to bring up that aren't about one part of the body (the score itself, logged falls).
 */
export default function AreaCards({ areas, wider = [], base, cur, title }) {
  const big = areas.filter((a) => a.level === 'notable'), small = areas.filter((a) => a.level === 'watch');
  return <>
    {(big.length > 0 || wider.length > 0) && <section className="tw-areas" aria-labelledby="bring-h">
      <h2 id="bring-h">{title}</h2>
      {wider.map((it) => <p key={it.key} className={`tw-wider ${it.key}`}><Icon name="alert" size={22} /><span><b>{it.title}</b> {it.points.join('. ')}</span></p>)}
      <div className="area-grid">{big.map((a) => <AreaCard key={a.id} area={a} base={base} cur={cur} />)}</div>
    </section>}
    {small.length > 0 && <section className="tw-areas" aria-labelledby="small-h">
      <h2 id="small-h">Smaller changes</h2>
      <div className="area-grid">{small.map((a) => <AreaCard key={a.id} area={a} base={base} cur={cur} />)}</div>
    </section>}
    {!big.length && !small.length && !wider.length && <p className="tw-calm">Nothing changed enough to point out.</p>}
  </>;
}
