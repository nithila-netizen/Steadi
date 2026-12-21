import Icon from './Icon.jsx';

// The one place the app tells a patient to raise something with their care team.
// It always lists exactly what changed, so the ask can't be misread.
// compact: area names only, with a button to the full list (for Home).
export default function BringUp({ items, go, compact = false }) {
  if (!items.length) return null;
  return (
    <section className={`bringup${compact ? ' compact' : ''}`} aria-labelledby="bringup-h">
      <h2 id="bringup-h"><Icon name="alert" size={20} /> Bring this up at your next appointment</h2>
      <p className="bringup-why">These changed the most since your first check-in. Tell your doctor or nurse at your next visit.</p>
      {compact
        ? <p className="bringup-areas">{items.map((it) => it.title).join(' · ')}</p>
        : <ul>
          {items.map((it) => <li key={it.key}><b>{it.title}</b>{it.points.map((pt) => <span key={pt}>{pt}</span>)}</li>)}
        </ul>}
      <p className="bringup-safety">Fell and got hurt, or suddenly feel much worse? Call your care team today.</p>
      {go && <button type="button" className="btn" onClick={() => go(compact ? 'twin' : 'report')}>{compact ? 'See what changed' : 'Show this to my care team'} <Icon name="arrowRight" size={16} /></button>}
    </section>
  );
}
