import { useMemo } from 'react';

/** Soft snowfall. Fixed, never intercepts clicks, hidden for reduced-motion users. */
export function Snow({ count = 44 }: { count?: number }) {
  const flakes = useMemo(() => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    return Array.from({ length: count }, (_, i) => ({
      i,
      x: rnd() * 100,
      s: 3 + rnd() * 5,
      o: 0.45 + rnd() * 0.45,
      d: 9 + rnd() * 12,
      delay: -rnd() * 20,
      drift: (rnd() - 0.5) * 120,
    }));
  }, [count]);
  return (
    <div className="snow" aria-hidden="true">
      {flakes.map((f) => (
        <span
          key={f.i}
          className="flake"
          style={{
            ['--x' as string]: `${f.x}%`,
            ['--s' as string]: `${f.s}px`,
            ['--o' as string]: f.o,
            ['--d' as string]: `${f.d}s`,
            ['--delay' as string]: `${f.delay}s`,
            ['--drift' as string]: `${f.drift}px`,
          }}
        />
      ))}
    </div>
  );
}

function Bell() {
  return (
    <svg viewBox="0 0 44 66" width="34" height="51">
      <line x1="22" y1="0" x2="22" y2="12" stroke="#c98f1e" strokeWidth="2" />
      <circle cx="22" cy="13" r="3.5" fill="#f0be52" stroke="#c98f1e" strokeWidth="1.5" />
      <path d="M22 14c-11 2-13 15-14 26l-4 7h36l-4-7c-1-11-3-24-14-26z" fill="#f0be52" stroke="#c98f1e" strokeWidth="2" strokeLinejoin="round" />
      <path d="M14 22c-2 6-3 12-3 18" fill="none" stroke="#fff6d6" strokeWidth="2" strokeLinecap="round" opacity=".7" />
      <rect x="3" y="45" width="38" height="5" rx="2.5" fill="#e3a83b" stroke="#c98f1e" strokeWidth="1.5" />
      <circle cx="22" cy="56" r="5" fill="#e3a83b" stroke="#c98f1e" strokeWidth="1.5" />
      <path d="M22 6c-3-5-9-4-9 0s6 4 9 0zm0 0c3-5 9-4 9 0s-6 4-9 0z" fill="#b8203a" opacity=".95" />
    </svg>
  );
}

/** Two golden bells that hang from the ribbon and sway. */
export function Bells() {
  return (
    <div className="bells" aria-hidden="true">
      <span className="bell b1"><Bell /></span>
      <span className="bell b2"><Bell /></span>
    </div>
  );
}

/** Santa peeking over the top of the sign-up card. */
export function Santa() {
  return (
    <svg className="santa" viewBox="0 0 120 110" width="92" height="84" aria-hidden="true">
      <ellipse cx="60" cy="60" rx="33" ry="26" fill="#f6c9a4" />
      <path d="M22 60c-4 34 22 46 38 46s42-12 38-46z" fill="#fff" />
      <path d="M22 46C24 12 70 2 92 20c6 6 8 16 6 26z" fill="#c8102e" />
      <rect x="15" y="42" width="90" height="15" rx="7.5" fill="#fff" />
      <circle cx="94" cy="16" r="9" fill="#fff" />
      <circle cx="47" cy="63" r="3.2" fill="#26201a" />
      <circle cx="73" cy="63" r="3.2" fill="#26201a" />
      <path d="M41 56q6-4 11 0M68 56q6-4 11 0" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="39" cy="71" r="5" fill="#f08d8d" opacity=".55" />
      <circle cx="81" cy="71" r="5" fill="#f08d8d" opacity=".55" />
      <circle cx="60" cy="70" r="5.5" fill="#e8806c" />
      <path d="M60 76c-9-6-24-2-22 8 3 8 16 4 22-3 6 7 19 11 22 3 2-10-13-14-22-8z" fill="#fff" />
    </svg>
  );
}

/** A small Christmas tree with twinkling lights and presents. */
export function Tree() {
  const lights: [number, number, string][] = [
    [66, 58, '#e8505b'], [96, 84, '#f0be52'], [52, 108, '#f0be52'], [104, 124, '#e8505b'],
    [72, 140, '#ffffff'], [120, 150, '#f0be52'], [44, 152, '#e8505b'], [88, 52, '#ffffff'],
  ];
  return (
    <svg className="tree" viewBox="0 -8 160 214" width="168" height="225" aria-hidden="true">
      <rect x="71" y="164" width="18" height="24" rx="2" fill="#6b4226" />
      <path d="M80 62L20 162h120z" fill="#176b45" />
      <path d="M80 34L32 116h96z" fill="#1f8a58" />
      <path d="M80 8L42 76h76z" fill="#2aa36b" />
      <path d="M80 -6l4.5 9.5 10.5 1.4-7.7 7.2 2 10.4L80 17.3l-9.3 4.7 2-10.4-7.7-7.2 10.5-1.4z" fill="#f0be52" stroke="#c98f1e" strokeWidth="1" />
      {lights.map(([x, y, c], i) => (
        <circle key={i} className="light" style={{ animationDelay: `${(i % 4) * 0.45}s` }} cx={x} cy={y} r="4.5" fill={c} />
      ))}
      <rect x="14" y="174" width="34" height="26" rx="2" fill="#b8203a" />
      <rect x="28" y="174" width="6" height="26" fill="#f0be52" />
      <rect x="14" y="184" width="34" height="5" fill="#f0be52" opacity=".9" />
      <rect x="112" y="182" width="30" height="18" rx="2" fill="#f0be52" />
      <rect x="124" y="182" width="6" height="18" fill="#b8203a" />
    </svg>
  );
}

const BULBS = ['#e8505b', '#f0be52', '#4cc38a', '#5bb5e6', '#ff8fb1'];

/** A string of twinkling Christmas lights along the top of the screen. */
export function Lights() {
  const segs = Array.from({ length: 26 }, (_, i) => i);
  return (
    <div className="lights" aria-hidden="true">
      {segs.map((i) => (
        <span className="seg" key={i}>
          <svg viewBox="0 0 120 30" width="120" height="30">
            <path d="M0 4Q60 22 120 4" fill="none" stroke="#0a2019" strokeWidth="2" />
          </svg>
          {[[24, 10], [60, 13], [96, 10]].map(([x, y], j) => {
            const c = BULBS[(i * 3 + j) % BULBS.length];
            return (
              <span
                key={j}
                className="bulb"
                style={{ left: x - 5, top: y + 1, background: c, boxShadow: `0 0 12px 3px ${c}`, animationDelay: `${((i * 3 + j) % 5) * 0.37}s` }}
              />
            );
          })}
        </span>
      ))}
    </div>
  );
}

function Reindeer({ nose = false }: { nose?: boolean }) {
  return (
    <g>
      <path d="M8 38c6-2 18-2 30 0 8 1 16 0 20-4l6-14c1-3 5-3 6 0l-2 12c8 1 12 6 12 12 0 8-6 12-14 12-4 0-6 2-8 6l-3 14h-6l2-12-18 2-4 10h-6l4-14c-8-2-14-6-18-12z" fill="#8a5a33" />
      <path d="M72 24l-4-14m4 14l8-12m-8 12l12-6M80 22l2-10" stroke="#6b4226" strokeWidth="3" strokeLinecap="round" fill="none" />
      <circle cx="84" cy="36" r="2" fill="#26201a" />
      <circle cx="94" cy="44" r="4.5" fill={nose ? '#e8302f' : '#4a2c17'} />
      {nose && <circle cx="94" cy="44" r="8" fill="#e8302f" opacity=".25" />}
    </g>
  );
}

/** Santa, his sleigh and two reindeer. Flies across the screen once, left to right. */
export function Sleigh() {
  return (
    <div className="sleigh" aria-hidden="true">
      <svg viewBox="0 0 440 120" width="380" height="104">
        <g transform="translate(150 22) scale(.62)"><Reindeer /></g>
        <g transform="translate(250 22) scale(.62)"><Reindeer nose /></g>
        <path d="M70 78C180 70 260 60 300 52" stroke="#c98f1e" strokeWidth="2" fill="none" />
        <g>
          <path d="M6 54h98c0 20-10 38-34 38H30C14 92 6 76 6 54z" fill="#b8203a" />
          <path d="M6 54h98v8H6z" fill="#8f1730" />
          <path d="M0 98c10 6 90 6 108 0 6-2 6-8 0-10" stroke="#e3a83b" strokeWidth="4" fill="none" strokeLinecap="round" />
          <circle cx="48" cy="40" r="14" fill="#c8102e" />
          <circle cx="48" cy="34" r="8" fill="#f6c9a4" />
          <path d="M40 38c0 14 16 14 16 0z" fill="#fff" />
          <path d="M38 30c2-12 18-12 20 0z" fill="#c8102e" />
          <circle cx="50" cy="20" r="3.5" fill="#fff" />
          <g>
            <rect x="72" y="22" width="14" height="14" rx="2" fill="#4cc38a" stroke="#1f8a58" />
            <rect x="77" y="22" width="4" height="14" fill="#f0be52" />
            <rect x="86" y="27" width="12" height="11" rx="2" fill="#5bb5e6" stroke="#2f86b8" />
            <path d="M68 60C60 44 64 36 76 33h16c12 3 16 11 8 27z" fill="#8a5a33" stroke="#6b4226" strokeWidth="1.5" />
            <path d="M72 36c4 4 18 4 22 0" stroke="#e3a83b" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M82 38l-5 6m5-6l5 6" stroke="#e3a83b" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M70 50c4 2 8 2 12 0" stroke="#b8203a" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".8" />
          </g>
        </g>
      </svg>
    </div>
  );
}
