import { useCallback, useEffect, useState } from 'react';
import { Authenticator } from '@aws-amplify/ui-react';
import { santa, myGroups, type MyGroup, type View } from './api';
import { Bells, Lights, Santa, Sleigh, Snow, Tree } from './Decor';
import { ChatPanel } from './Chat';

function GiftIcon({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="4" y="13" width="24" height="15" rx="2" fill="#B8203A" />
      <rect x="3" y="9" width="26" height="6" rx="2" fill="#D3344D" />
      <rect x="14" y="9" width="4" height="19" fill="#E3A83B" />
      <path d="M16 9c-1-4-6-6-7-3s3 3 7 3zm0 0c1-4 6-6 7-3s-3 3-7 3z" fill="none" stroke="#E3A83B" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function GiftBox({ open }: { open: boolean }) {
  return (
    <svg className={'giftbox' + (open ? ' is-open' : '')} viewBox="0 0 240 210" role="img" aria-label={open ? 'Open gift box' : 'Closed gift box'}>
      <ellipse cx="120" cy="198" rx="86" ry="8" fill="#173F35" opacity=".12" />
      <rect x="36" y="96" width="168" height="98" rx="4" fill="#B8203A" />
      <rect x="108" y="96" width="24" height="98" fill="#E3A83B" />
      <g className="lid">
        <rect x="26" y="66" width="188" height="36" rx="5" fill="#D3344D" />
        <rect x="108" y="66" width="24" height="36" fill="#E3A83B" />
        <path d="M120 66C108 36 70 30 68 48c-2 14 30 18 52 18zM120 66c12-30 50-36 52-18 2 14-30 18-52 18z" fill="#F0BE52" stroke="#C98F1E" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="120" cy="64" r="8" fill="#E3A83B" stroke="#C98F1E" strokeWidth="2" />
      </g>
    </svg>
  );
}

function Group({ code, onLeave }: { code: string; onLeave: () => void }) {
  const [v, setV] = useState<View | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [wish, setWish] = useState('');
  const [exA, setExA] = useState('');
  const [exB, setExB] = useState('');
  const [reveal, setReveal] = useState(false);
  const [copied, setCopied] = useState(false);

  const run = useCallback(async (action: string, payload: Record<string, unknown> = {}) => {
    setBusy(true);
    setErr('');
    try {
      const next = await santa(action, { code, ...payload });
      setV(next);
      return next;
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }, [code]);

  useEffect(() => {
    run('get').then((n) => n && setWish(n.myWishlist));
  }, [run]);

  if (!v) {
    return (
      <main className="page narrow">
        <p className={err ? 'error' : 'muted'}>{err || 'Loading your group…'}</p>
        <button onClick={onLeave}>Back</button>
      </main>
    );
  }

  const share = `${location.origin}${location.pathname}?code=${v.code}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(share);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked: the link stays selectable */ }
  };

  return (
    <main className="page">
      <div className="crumbs">
        <button className="link" onClick={onLeave}>← All groups</button>
        <button className="small" disabled={busy} onClick={() => run('get')}>Refresh</button>
      </div>

      <header className="group-head">
        <div>
          <h1>{v.name}</h1>
          <p className="muted">
            {v.members.length} {v.members.length === 1 ? 'person' : 'people'}
            {v.budget ? `, budget ${v.budget}` : ''}
            {v.status === 'drawn' ? ', names drawn' : ', waiting to draw'}
          </p>
        </div>
        {v.status === 'open' && (
          <div className="giftcode">
            <span className="giftcode-label">Join code</span>
            <strong>{v.code}</strong>
          </div>
        )}
      </header>

      {err && <p className="error" role="alert">{err}</p>}

      <div className="layout">
        <div className="col">
          {v.status === 'open' && (
            <section className="panel">
              <h2>Invite your friends</h2>
              <p className="muted">Send this link. They sign up, and the code fills in by itself.</p>
              <div className="copyrow">
                <input readOnly value={share} onFocus={(e) => e.target.select()} aria-label="Invite link" />
                <button onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button>
              </div>
            </section>
          )}

          <section className="panel">
            <h2>Who's in</h2>
            <ul className="chips">
              {v.members.map((m) => (
                <li key={m.id} className={m.id === v.me ? 'chip me' : 'chip'}>
                  <span>{m.name}{m.id === v.me ? ' (you)' : ''}</span>
                  {v.isOwner && m.id !== v.me && (
                    <button
                      className="chip-x"
                      disabled={busy}
                      aria-label={`Drop out ${m.name}`}
                      title={`Drop out ${m.name}`}
                      onClick={() => confirm(`Remove ${m.name} from the group?`) && run('dropout', { memberId: m.id })}
                    >
                      ×
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {v.isOwner && v.members.length > 1 && v.status === 'drawn' && (
              <p className="muted tip">Dropping someone after the draw only changes the people it has to. Everyone else keeps their pick.</p>
            )}
          </section>

          <section className="panel wish">
            <h2>Your wishlist</h2>
            <p className="muted">Only the person who draws you will see this.</p>
            <textarea rows={5} value={wish} onChange={(e) => setWish(e.target.value)} placeholder="Books, warm socks, filter coffee…" aria-label="Your wishlist" />
            <button disabled={busy} onClick={() => run('wishlist', { items: wish })}>Save wishlist</button>
          </section>
        </div>

        <div className="col">
          {v.status === 'drawn' && (
            <section className="panel stage">
              <h2>Your Secret Santa pick</h2>
              {v.myRecipientChanged && (
                <p className="notice">Someone dropped out, so your pick changed.</p>
              )}
              {v.myRecipient ? (
                <>
                  <button
                    className={'boxbtn' + (reveal ? ' is-open' : '')}
                    onClick={() => setReveal((r) => !r)}
                    aria-expanded={reveal}
                    aria-label={reveal ? 'Close the gift box' : 'Open the gift box'}
                  >
                    <GiftBox open={reveal} />
                    {!reveal && <span className="hint">Tap the box</span>}
                  </button>
                  <div className={'tag' + (reveal ? ' show' : '')} aria-hidden={!reveal}>
                    <span className="tag-to">You are gifting</span>
                    <strong className="tag-name">{v.myRecipient.name}</strong>
                    <span className="tag-wish-label">Their wishlist</span>
                    <p className="tag-wish">{v.myRecipient.wishlist || 'They have not added one yet.'}</p>
                  </div>
                </>
              ) : (
                <p>You have no pick. Ask the organiser to redraw.</p>
              )}
            </section>
          )}

          {v.status === 'drawn' && v.myRecipient && <ChatPanel code={code} />}

          {v.isOwner && v.status === 'open' && (
            <section className="panel">
              <h2>Who shouldn't draw each other?</h2>
              <p className="muted">Couples, feuding uncles. You will not be able to see who drew whom.</p>
              <div className="row">
                <select value={exA} onChange={(e) => setExA(e.target.value)} aria-label="First person">
                  <option value="">Person</option>
                  {v.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
                <span className="pairsign" aria-hidden="true">✕</span>
                <select value={exB} onChange={(e) => setExB(e.target.value)} aria-label="Second person">
                  <option value="">Person</option>
                  {v.members.filter((m) => m.id !== exA).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
                <button disabled={busy || !exA || !exB} onClick={() => run('exclude', { a: exA, b: exB }).then(() => { setExA(''); setExB(''); })}>Add</button>
              </div>
              {v.exclusions.length > 0 && (
                <ul className="pairs">
                  {v.exclusions.map((e) => (
                    <li key={e.id}>
                      <span>{e.a} <i>and</i> {e.b}</span>
                      <button className="small" onClick={() => run('unexclude', { id: e.id })}>Remove</button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {v.isOwner && v.status === 'open' && (
            <section className="panel drawpanel">
              <h2>Ready to draw?</h2>
              <p className="muted">{v.drawReady ? 'Everyone who has joined gets a name. You will only see your own.' : 'You need at least 3 people to draw.'}</p>
              <button className="primary" disabled={busy || !v.drawReady} onClick={() => run('draw')}>Draw names</button>
            </section>
          )}

          {v.isOwner && (
            <section className="panel">
              <h2>Delete this group</h2>
              <p className="muted">Removes the group, every pick and every wishlist for everyone. This cannot be undone.</p>
              <button
                className="danger"
                disabled={busy}
                onClick={async () => {
                  if (!confirm(`Delete "${v.name}" for everyone? This cannot be undone.`)) return;
                  setBusy(true);
                  try { await santa('delete', { code }); onLeave(); } catch (e) { setErr(e instanceof Error ? e.message : 'Could not delete the group'); setBusy(false); }
                }}
              >
                Delete group
              </button>
            </section>
          )}

          {v.isOwner && v.status === 'drawn' && (
            <section className="panel">
              <h2>Start over</h2>
              <p className="muted">Use this if a dropout left no valid fix, or you want to change the exclusions. Everyone gets a new pick.</p>
              <button className="danger" disabled={busy} onClick={() => confirm('Clear all picks and draw again? Everyone gets a new pick.') && run('redraw')}>
                Reset and redraw
              </button>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}

function Home({ onOpen }: { onOpen: (code: string) => void }) {
  const initial = new URLSearchParams(location.search).get('code') ?? '';
  const [myName, setMyName] = useState('');
  const [name, setName] = useState('');
  const [budget, setBudget] = useState('');
  const [code, setCode] = useState(initial);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [groups, setGroups] = useState<MyGroup[]>([]);
  const [mode, setMode] = useState<'create' | 'join'>(initial ? 'join' : 'create');
  useEffect(() => { myGroups().then(setGroups).catch(() => {}); }, []);

  const go = async (action: 'create' | 'join') => {
    setBusy(true);
    setErr('');
    try {
      const v = await santa(action, action === 'create' ? { name, budget, myName } : { code, myName });
      onOpen(v.code);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page home">
      <div className="pitch">
        <h1>Draw names. Keep the surprise.</h1>
        <p className="lede">
          A Secret Santa for friends in different cities. Nobody sees who drew whom, not even whoever runs it,
          and if someone drops out late, only the people it touches get a new name.
        </p>
        <ul className="points">
          <li>Pick the pairs who should not draw each other</li>
          <li>Wishlists only the person who drew you can read</li>
          <li>A late dropout never spoils anyone else's pick</li>
        </ul>
        {groups.length > 0 && (
          <div className="mygroups">
            <h2>Your groups</h2>
            <ul>
              {groups.map((g) => (
                <li key={g.code}>
                  <span>{g.name} <em>{g.status === 'open' ? 'waiting to draw' : 'names drawn'}</em></span>
                  <span className="rowbtns">
                    <button className="small" onClick={() => onOpen(g.code)}>Open</button>
                    {g.isOwner && (
                      <button
                        className="small ghost"
                        onClick={async () => {
                          if (!confirm(`Delete "${g.name}" for everyone? This cannot be undone.`)) return;
                          try {
                            await santa('delete', { code: g.code });
                            setGroups((gs) => gs.filter((x) => x.code !== g.code));
                          } catch (e) { setErr(e instanceof Error ? e.message : 'Could not delete the group'); }
                        }}
                      >
                        Delete
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="side">
      <Santa />
      <div className="sheet">
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={mode === 'create'} className={mode === 'create' ? 'on' : ''} onClick={() => setMode('create')}>Start a group</button>
          <button role="tab" aria-selected={mode === 'join'} className={mode === 'join' ? 'on' : ''} onClick={() => setMode('join')}>Join with a code</button>
        </div>
        {err && <p className="error" role="alert">{err}</p>}
        <label>Your name
          <input value={myName} onChange={(e) => setMyName(e.target.value)} placeholder="Asha" autoComplete="given-name" />
        </label>
        {mode === 'create' ? (
          <>
            <label>Group name
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Hostel Christmas" />
            </label>
            <label>Budget <span className="opt">(optional)</span>
              <input value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="₹500" />
            </label>
            <button className="primary wide" disabled={busy || !name || !myName} onClick={() => go('create')}>Create group</button>
          </>
        ) : (
          <>
            <label>Join code
              <input className="codeinput" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="K7M2QX" maxLength={6} />
            </label>
            <button className="primary wide" disabled={busy || code.length < 6 || !myName} onClick={() => go('join')}>Join group</button>
          </>
        )}
      </div>
      <Tree />
      </div>
    </main>
  );
}

function Shell({ signOut }: { signOut?: () => void }) {
  const [code, setCode] = useState<string | null>(() => localStorage.getItem('santa-code'));
  const open = (c: string | null) => {
    if (c) localStorage.setItem('santa-code', c); else localStorage.removeItem('santa-code');
    setCode(c);
  };
  return (
    <>
      <Sleigh />
      <header className="topbar">
        <a className="brand" href="/" onClick={(e) => { e.preventDefault(); open(null); }}>
          <GiftIcon /> <span>Secret Santa, Sorted</span>
        </a>
        <button className="small ghost" onClick={signOut}>Sign out</button>
      </header>
      <div className="ribbon" aria-hidden="true"><Bells /></div>
      {code ? <Group code={code} onLeave={() => open(null)} /> : <Home onOpen={open} />}
    </>
  );
}

const authComponents = {
  Header() {
    return (
      <div className="auth-head">
        <Lights />
        <Sleigh />
        <div className="auth-trees"><Tree /><Tree /></div>
        <GiftIcon size={44} />
        <h1>Secret Santa, Sorted</h1>
        <p>Sign in to draw names with your friends.</p>
      </div>
    );
  },
};

export default function App({ configured }: { configured: boolean }) {
  if (!configured) {
    return (
      <main className="page narrow">
        <h1>Secret Santa, Sorted</h1>
        <p>The backend is not connected yet. Deploy with AWS Amplify, which generates <code>amplify_outputs.json</code>.</p>
      </main>
    );
  }
  return (
    <div className="authwrap">
      <Snow />
      <Authenticator components={authComponents}>
        {({ signOut }) => <Shell signOut={signOut} />}
      </Authenticator>
    </div>
  );
}
