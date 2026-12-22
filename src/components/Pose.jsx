// Small drawings of the same person as on Results, in the poses the check-in and fall log talk about.
// Each limb is drawn twice: a slightly wider edge first, so the pale jumper still shows on white.
function Limb({ d, w, c }) {
  return <><path d={d} className="ps-edge" style={{ strokeWidth: w + 2 }} /><path d={d} className={`ps-${c}`} style={{ strokeWidth: w }} /></>;
}
function Head({ x, y, tilt = 0 }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <circle r="9" className="bs-skin" />
      <path className="bs-hat" d="M-10 -2 Q-10 -13 0 -13 Q10 -13 10 -2 z" /><path className="bs-brim" style={{ strokeWidth: 4 }} d="M-9.5 -2 H9.5" />
    </g>
  );
}
const Ground = () => <path className="ps-ground" d="M8 110 H112" />;
const Phone = ({ x, y, r = 0 }) => <rect className="ps-phone" x={-4} y={-7} width="8" height="14" rx="1.6" transform={`translate(${x} ${y}) rotate(${r})`} />;

const POSES = {
  walk: <>
    <Ground />
    <Limb c="jumper" w={8} d="M62 44 L50 55 L45 67" /><Limb c="skin" w={7} d="M45 67 L44 69" />
    <Limb c="trousers" w={11} d="M58 70 L48 88 L34 101" /><Limb c="skin" w={7} d="M33 104 L39 107" />
    <Limb c="trousers" w={11} d="M58 70 L70 86 L74 102" /><Limb c="skin" w={7} d="M75 107 L82 107" />
    <Limb c="jumper" w={17} d="M62 45 L59 66" /><Head x={66} y={25} tilt={4} />
    <Limb c="jumper" w={8} d="M63 45 L71 58 L83 57" /><Limb c="skin" w={7} d="M84 57 L86 56.5" /><Phone x={64} y={79} r={-35} />
  </>,
  stand: <>
    <Ground /><path className="ps-chair" d="M88 110 V58 M88 84 H106 V110" />
    <Limb c="trousers" w={11} d="M51 70 L51 103" /><Limb c="trousers" w={11} d="M63 70 L63 103" />
    <Limb c="skin" w={7} d="M48 107 L51 107" /><Limb c="skin" w={7} d="M63 107 L66 107" />
    <Limb c="jumper" w={8} d="M49 45 L43 58 L43 70" /><Limb c="skin" w={7} d="M43 72 L43 74" />
    <Limb c="jumper" w={8} d="M65 45 L71 58 L71 70" /><Limb c="skin" w={7} d="M71 72 L71 74" />
    <Limb c="jumper" w={21} d="M57 48 L57 65" /><Head x={57} y={24} /><Phone x={63} y={80} />
  </>,
  steady: <>
    <Ground />
    <Limb c="trousers" w={11} d="M54 70 L53 103" /><Limb c="trousers" w={11} d="M66 70 L67 103" />
    <Limb c="skin" w={7} d="M50 107 L53 107" /><Limb c="skin" w={7} d="M67 107 L70 107" />
    <Limb c="jumper" w={8} d="M52 45 L46 58 L45 70" /><Limb c="skin" w={7} d="M45 72 L45 74" />
    <Limb c="jumper" w={8} d="M68 45 L74 58 L75 70" /><Limb c="skin" w={7} d="M75 72 L75 74" />
    <Limb c="jumper" w={21} d="M60 48 L60 65" /><Head x={60} y={24} />
  </>,
  near: <>
    <Ground /><path className="ps-stone" d="M12 110 Q14 98 23 100 Q31 101 31 110 z" />
    <Limb c="jumper" w={8} d="M72 48 L84 62 L97 61" /><Limb c="skin" w={7} d="M98 61 L100 60" />
    <Limb c="trousers" w={11} d="M54 72 L44 84 L33 93" /><Limb c="skin" w={7} d="M31 96 L35 100" />
    <Limb c="trousers" w={11} d="M54 72 L70 84 L68 102" /><Limb c="skin" w={7} d="M69 107 L76 107" />
    <Limb c="jumper" w={17} d="M71 48 L57 67" /><Head x={82} y={31} tilt={28} />
    <Limb c="jumper" w={8} d="M72 47 L88 50 L99 42" /><Limb c="skin" w={7} d="M100 41 L102 39" />
  </>,
  fall: <>
    <Ground />
    <Limb c="trousers" w={11} d="M46 96 L68 100 L92 103" /><Limb c="skin" w={7} d="M97 102 L98 97" />
    <Limb c="trousers" w={11} d="M46 96 L68 82 L82 101" /><Limb c="skin" w={7} d="M85 106 L91 105" />
    <Limb c="jumper" w={17} d="M58 73 L47 92" /><Head x={67} y={55} tilt={18} />
    <Limb c="jumper" w={8} d="M56 72 L38 84 L30 99" /><Limb c="skin" w={7} d="M29 102 L27 105" />
    <path className="ps-motion" d="M88 40 L96 34 M92 52 L103 50 M80 32 L84 23" />
  </>,
  dropped: <>
    <Limb c="jumper" w={20} d="M10 16 L36 30" />
    <Limb c="skin" w={13} d="M46 36 L54 40" /><Limb c="skin" w={5} d="M58 38 L73 37" /><Limb c="skin" w={5} d="M58 42 L73 45" /><Limb c="skin" w={5} d="M54 46 L62 54" />
    <path className="ps-motion" d="M70 56 V66 M80 53 V64 M90 57 V66" />
    <g transform="translate(80 88) rotate(24)"><path className="ps-mug" d="M12 -6 q9 0 9 6 t-9 6" /><rect className="ps-mug-b" x="-13" y="-13" width="26" height="27" rx="4" /></g>
  </>,
  tap: <>
    <rect className="ps-screen" x="26" y="8" width="62" height="104" rx="9" />
    <circle className="ps-dot on" cx="45" cy="56" r="10" /><circle className="ps-dot" cx="70" cy="56" r="10" />
    <Limb c="jumper" w={18} d="M112 118 L104 104" /><Limb c="skin" w={15} d="M98 96 L92 88" /><Limb c="skin" w={8} d="M88 82 L73 61" />
  </>,
};

export default function Pose({ kind, className = '' }) {
  return <svg className={`pose ${className}`.trim()} viewBox="0 0 120 120" aria-hidden="true">{POSES[kind]}</svg>;
}
