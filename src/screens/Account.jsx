import Icon from '../components/Icon.jsx';
import { useStore, CLOUD_ENABLED } from '../store.jsx';
import { useConfirm } from '../components/Confirm.jsx';
import { useState } from 'react';
import { readPrefs, savePrefs } from '../lib/prefs.js';

export default function Account({ go }) {
  const { user, signOut, deleteAll, checkins, scans } = useStore();
  const confirm = useConfirm();
  const [prefs, setPrefs] = useState(readPrefs());
  const toggleBig = () => { const p = { ...prefs, big: !prefs.big }; setPrefs(p); savePrefs(p); };
  const where = { cloud: 'Saved to your account. Only you can see it.', device: 'Saved in this browser on this device only.', demo: 'Demo patient. Nothing is saved.' }[user.mode];
  return (
    <div className="wrap">
      <h1>Your account</h1>
      <section className="card">
        <div className="score-row" style={{ gap: 14 }}><span className="avatar" style={{ width: 52, height: 52, fontSize: '1.4rem' }}>{user.name[0]?.toUpperCase()}</span>
          <div><h3 style={{ margin: 0 }}>{user.name}</h3><p className="muted" style={{ margin: 0 }}>{user.email || (user.mode === 'demo' ? 'Demo patient' : 'Profile on this device')}</p></div></div>
        <p style={{ marginTop: 14 }}>{checkins.length} check-ins and {scans.length} scan reports. {where}</p>
        {user.mode === 'device' && CLOUD_ENABLED && <p className="notice">Want your data on every device? Create an account. Your on-device check-ins stay here.</p>}
        <div className="actions" style={{ marginBottom: 0 }}>
          <button type="button" className="btn" onClick={async () => { await signOut(); go('welcome'); }}><Icon name="logout" size={18} /> {user.mode === 'demo' ? 'Leave the demo' : 'Sign out'}</button>
          {user.mode !== 'demo' && <button type="button" className="btn danger" onClick={async () => { if (await confirm('Delete every check-in and scan report? This can’t be undone.', 'Delete everything', true)) await deleteAll(); }}><Icon name="trash" size={18} /> Delete all my data</button>}
        </div>
      </section>
      <section className="card">
        <h3>Easier to see and tap</h3>
        <p className="muted">Larger text and bigger buttons. Helpful if your fingertips are numb or your eyes are tired.</p>
        <button type="button" className="btn" role="switch" aria-checked={!!prefs.big} onClick={toggleBig}>{prefs.big ? 'Larger text and buttons: on' : 'Larger text and buttons: off'}</button>
      </section>
      <section className="card">
        <h3>Put Steadi on your home screen</h3>
        <p className="muted">It then opens like an app. iPhone: in Safari, tap Share, then “Add to Home Screen”. Android: in Chrome, tap the menu, then “Add to Home screen”.</p>
      </section>
      <section className="card">
        <h3>About this app</h3>
        <p className="muted">Steadi is an early prototype, not a medical device, and it hasn’t been clinically validated. It measures walking, balance, and hand function, which can change for many reasons. Only your care team can tell what a change means.</p>
        <p className="fine">Gemma 4 reads radiology reports and writes the plain-language explanations. The measurements and the score are fixed code, not AI.</p>
      </section>
    </div>
  );
}
