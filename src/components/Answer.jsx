// 0–10 rating buttons and single-choice options, shared by the check-in and the Steadi Test.
const WORD = (v) => (v === 0 ? 'None' : v <= 3 ? 'Mild' : v <= 6 ? 'Moderate' : 'Severe');

export function Scale({ id, label, value, onChange }) {
  return (
    <fieldset className="nrs">
      <legend className="sr-only">{label}</legend>
      <div className="nrs-row" role="radiogroup" aria-label={label}>
        {Array.from({ length: 11 }, (_, i) => (
          <button key={i} id={`${id}-${i}`} type="button" role="radio" aria-checked={value === i} aria-pressed={value === i} aria-label={`${i} out of 10, ${WORD(i)}`} onClick={() => onChange(i)}>{i}</button>
        ))}
      </div>
      <div className="nrs-bands" aria-hidden="true"><span style={{ flex: 1 }}>None</span><span style={{ flex: 3 }}>Mild</span><span style={{ flex: 3 }}>Moderate</span><span style={{ flex: 4 }}>Severe</span></div>
      {value != null && <p className="nrs-val" aria-live="polite">You chose <b>{value}</b> ({WORD(value)})</p>}
    </fieldset>
  );
}

export function Options({ label, options, value, onChange }) {
  return (
    <div className="opts" role="radiogroup" aria-label={label}>
      {options.map(([v, t]) => (
        <button key={String(v)} type="button" role="radio" aria-checked={value === v} aria-pressed={value === v} onClick={() => onChange(v)}><span className="rb" aria-hidden="true" />{t}</button>
      ))}
    </div>
  );
}
