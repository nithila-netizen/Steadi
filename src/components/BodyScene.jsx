// The person on the Results page: each area that changed is marked on the body and labelled beside it.
const W = 360, H = 400;
// Where each label's line meets the body, and where the label sits (percent of the scene).
const SPOTS = {
  balance: { dot: [201, 84], side: 'right', y: 84 },
  hands: { dot: [122, 224], side: 'left', y: 190 },
  walking: { dot: [198, 282], side: 'right', y: 268 },
  feet: { dot: [158, 347], side: 'left', y: 338 },
};
const EDGE = 110; // label width in scene units

const BLADES = Array.from({ length: 46 }, (_, k) => {
  const x = 14 + k * 7.3 + ((k * 37) % 5);
  const rise = Math.sqrt(Math.max(0, 1 - ((x - 180) / 176) ** 2)) * 52;
  return { x, y: 396 - rise, h: 8 + ((k * 53) % 9), lean: ((k * 29) % 9) - 4 };
});

// level: which areas are marked. glow: optional 0 to 1 strength per area, for the check-in.
function Person({ level = {}, glow }) {
  const on = (id) => (glow ? glow[id] > 0 : level[id] === 'notable' || level[id] === 'watch');
  const halo = (id) => (glow ? { opacity: 0.12 + glow[id] * 0.6 } : undefined);
  return (
    <g>
      {on('balance') && <g className="bs-swing"><path d="M143 58 Q136 78 141 99" /><path d="M132 52 Q122 78 129 105" /><path d="M217 58 Q224 78 219 99" /><path d="M228 52 Q238 78 231 105" /></g>}
      {on('hands') && <><circle className="bs-halo" style={halo('hands')} cx="122" cy="226" r="24" /><circle className="bs-halo" style={halo('hands')} cx="238" cy="226" r="24" /></>}
      {/* legs and bare feet */}
      <path className="bs-leg" d="M167 212 L163 274 L161 334" /><path className="bs-leg" d="M193 212 L197 274 L199 334" />
      {on('feet') && <><ellipse className="bs-halo" style={halo('feet')} cx="156" cy="346" rx="27" ry="19" /><ellipse className="bs-halo" style={halo('feet')} cx="204" cy="346" rx="27" ry="19" /></>}
      <path className="bs-skin" d="M153 332 h15 v10 q0 13 -13 13 q-15 0 -14 -9 q1 -6 12 -8 z" />
      <path className="bs-skin" d="M207 332 h-15 v10 q0 13 13 13 q15 0 14 -9 q-1 -6 -12 -8 z" />
      <path className="bs-cuff" d="M148 326 h26 M186 326 h26" />
      {/* neck, arms, jumper */}
      <path className="bs-skin" d="M171 92 h18 v24 h-18 z" />
      <ellipse className="bs-skin" cx="122" cy="224" rx="9.5" ry="12" transform="rotate(14 122 224)" /><ellipse className="bs-skin" cx="238" cy="224" rx="9.5" ry="12" transform="rotate(-14 238 224)" />
      <path className="bs-arm" d="M153 128 Q136 164 126 209" /><path className="bs-arm" d="M207 128 Q224 164 234 209" />
      <path className="bs-jumper" d="M164 109 Q180 118 196 109 Q216 113 218 130 L211 216 Q180 225 149 216 L142 130 Q144 113 164 109 z" />
      <path className="bs-rib" d="M150 207 Q180 216 210 207" /><path className="bs-rib" d="M164 110 Q180 122 196 110" />
      {/* head and knitted hat */}
      <ellipse className="bs-skin" cx="180" cy="76" rx="20" ry="24" />
      <path className="bs-hat" d="M158 66 Q157 40 180 40 Q203 40 202 66 z" />
      <path className="bs-brim" d="M159 66 Q180 60 201 66" />
      <path className="bs-face" d="M172 78 v1.5 M188 78 v1.5 M176 88 Q180 89.5 184 88" />
    </g>
  );
}

// Close-ups of the same drawing.
const CROPS = { feet: '112 292 136 74', hands: '78 176 204 76' };
/** Feet or hands close up; the mark gets stronger with the 0 to 10 rating the person picks. */
export function BodyCrop({ area, rating = 0 }) {
  return <svg className="body-crop" viewBox={CROPS[area]} aria-hidden="true">{area === 'feet' && <ellipse className="bs-floor" cx="180" cy="352" rx="62" ry="9" />}<Person glow={{ [area]: rating / 10 }} /></svg>;
}

// Before there is anything to show, the labels say what a check-in covers.
export const CHECKIN_PREVIEW = [
  { id: 'balance', title: 'Balance', level: 'calm', headline: 'Stand still for 20 seconds' },
  { id: 'hands', title: 'Hands', level: 'calm', headline: 'Numbness and tapping' },
  { id: 'walking', title: 'Walking', level: 'calm', headline: 'Walk for 30 seconds' },
  { id: 'feet', title: 'Feet', level: 'calm', headline: 'Numbness and pain' },
];

export default function BodyScene({ areas, onPick }) {
  const level = Object.fromEntries(areas.map((a) => [a.id, a.level]));
  const byId = Object.fromEntries(areas.map((a) => [a.id, a]));
  return (
    <div className="bodyscene">
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs>
          <linearGradient id="bs-hill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="bs-hill-a" /><stop offset="0.8" className="bs-hill-b" />
          </linearGradient>
        </defs>
        <g className="bs-blades">{BLADES.map((b) => <path key={b.x} d={`M${b.x} ${b.y + 4} q${b.lean / 3} ${-b.h / 2} ${b.lean} ${-b.h}`} />)}</g>
        <path d="M4 396 A176 52 0 0 1 356 396 z" fill="url(#bs-hill)" />
        <Person level={level} />
        {Object.entries(SPOTS).map(([id, s]) => (
          <g key={id} className={`bs-pin ${level[id]}`}>
            <line x1={s.side === 'left' ? EDGE - 6 : W - EDGE + 6} y1={s.y} x2={s.dot[0]} y2={s.dot[1]} />
            <circle cx={s.dot[0]} cy={s.dot[1]} r="5" />
          </g>
        ))}
      </svg>
      {['balance', 'hands', 'walking', 'feet'].map((id) => {
        const a = byId[id], s = SPOTS[id];
        const inner = <><b>{a.title}</b><span>{a.headline}</span></>;
        const props = { className: `bs-label ${s.side} ${a.level}`, style: { top: `${(s.y / H) * 100}%` } };
        return onPick && a.level !== 'calm'
          ? <button key={id} type="button" {...props} onClick={() => onPick(id)}>{inner}</button>
          : <div key={id} {...props}>{inner}</div>;
      })}
    </div>
  );
}
