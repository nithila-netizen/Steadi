import Icon from './Icon.jsx';

// Home's reminder to raise something at the next appointment. It names the areas that changed;
// the Results page shows each one as a picture.
export default function BringUp({ items, go }) {
  if (!items.length) return null;
  return (
    <section className="bringup" aria-labelledby="bringup-h">
      <h2 id="bringup-h"><Icon name="alert" size={20} /> Bring this up at your next appointment</h2>
      <p className="bringup-why">These changed the most since your first check-in. Tell your doctor or nurse at your next visit.</p>
      <p className="bringup-areas">{items.map((it) => it.title).join(' · ')}</p>
      <p className="bringup-safety">Fell and got hurt, or suddenly feel much worse? Call your care team today.</p>
      <button type="button" className="btn" onClick={() => go('twin')}>See what changed <Icon name="arrowRight" size={16} /></button>
    </section>
  );
}
