import { useCallback, useEffect, useState } from 'react';
import { Authenticator } from '@aws-amplify/ui-react';
import { santa, myGroups, type MyGroup, type View } from './api';

function Group({ code, onLeave }: { code: string; onLeave: () => void }) {
  const [v, setV] = useState<View | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [wish, setWish] = useState('');
  const [exA, setExA] = useState('');
  const [exB, setExB] = useState('');
  const [reveal, setReveal] = useState(false);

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

  if (!v) return <main><p>{err || 'Loading…'}</p><button onClick={onLeave}>Back</button></main>;

  const share = `${location.origin}${location.pathname}?code=${v.code}`;
  const others = v.members.filter((m) => m.id !== v.me);

  return (
    <main>
      <button className="link" onClick={onLeave}>← All groups</button>
      <button className="small" disabled={busy} onClick={() => run('get')}>Refresh</button>
      <h1>🎁 {v.name}</h1>
      <p className="muted">Budget: {v.budget || 'not set'} · {v.members.length} people · {v.status === 'open' ? 'Waiting to draw' : 'Drawn'}</p>
      {err && <p className="error" role="alert">{err}</p>}

      {v.status === 'open' && (
        <section>
          <h2>Invite friends</h2>
          <p>Code <strong className="code">{v.code}</strong></p>
          <input readOnly value={share} onFocus={(e) => e.target.select()} aria-label="Invite link" />
        </section>
      )}

      <section>
        <h2>Who's in</h2>
        <ul>
          {v.members.map((m) => (
            <li key={m.id}>
              {m.name}{m.id === v.me ? ' (you)' : ''}
              {v.isOwner && m.id !== v.me && (
                <button className="small danger" disabled={busy} onClick={() => confirm(`Remove ${m.name}?`) && run('dropout', { memberId: m.id })}>
                  Drop out
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Your wishlist</h2>
        <p className="muted">Only the person who draws you will see this.</p>
        <textarea rows={4} value={wish} onChange={(e) => setWish(e.target.value)} placeholder="Books, warm socks, filter coffee…" />
        <button disabled={busy} onClick={() => run('wishlist', { items: wish })}>Save wishlist</button>
      </section>

      {v.isOwner && v.status === 'open' && (
        <section>
          <h2>Who must not draw each other?</h2>
          <p className="muted">Couples, feuding uncles. You will not be able to see who drew whom.</p>
          <div className="row">
            <select value={exA} onChange={(e) => setExA(e.target.value)} aria-label="First person">
              <option value="">Person</option>
              {v.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <select value={exB} onChange={(e) => setExB(e.target.value)} aria-label="Second person">
              <option value="">Person</option>
              {v.members.filter((m) => m.id !== exA).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <button disabled={busy || !exA || !exB} onClick={() => run('exclude', { a: exA, b: exB }).then(() => { setExA(''); setExB(''); })}>Add</button>
          </div>
          <ul>
            {v.exclusions.map((e) => (
              <li key={e.id}>{e.a} ↔ {e.b} <button className="small" onClick={() => run('unexclude', { id: e.id })}>Remove</button></li>
            ))}
          </ul>
        </section>
      )}

      {v.isOwner && v.status === 'open' && (
        <section>
          <button className="primary" disabled={busy || !v.drawReady} onClick={() => run('draw')}>
            Draw names
          </button>
          {!v.drawReady && <p className="muted">Need at least 3 people.</p>}
        </section>
      )}

      {v.isOwner && v.status === 'drawn' && (
        <section>
          <h2>Organiser</h2>
          <p className="muted">Start over if a dropout left no valid fix, or you changed the exclusions. Everyone gets new picks.</p>
          <button className="danger" disabled={busy} onClick={() => confirm('Clear all picks and draw again? Everyone gets a new pick.') && run('redraw')}>
            Reset and redraw
          </button>
        </section>
      )}

      {v.status === 'drawn' && (
        <section className="reveal">
          <h2>Your Secret Santa pick</h2>
          {v.myRecipientChanged && <p className="notice">Heads up: someone dropped out, so your pick changed.</p>}
          {!reveal ? (
            <button className="primary" onClick={() => setReveal(true)}>Tap to reveal</button>
          ) : v.myRecipient ? (
            <>
              <p className="big">You are gifting <strong>{v.myRecipient.name}</strong></p>
              <p className="muted">Their wishlist</p>
              <p className="wishlist">{v.myRecipient.wishlist || 'They have not added one yet.'}</p>
              <button className="small" onClick={() => setReveal(false)}>Hide</button>
            </>
          ) : (
            <p>You have no pick. Ask the organiser.</p>
          )}
          {others.length === 0 && <p>Everyone else dropped out.</p>}
        </section>
      )}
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
    <main>
      <h1>🎅 Secret Santa, Sorted</h1>
      <p className="muted">Exclusions that hold, private wishlists, and late dropouts that do not spoil the surprise.</p>
      {err && <p className="error" role="alert">{err}</p>}
      {groups.length > 0 && (
        <section>
          <h2>Your groups</h2>
          <ul>
            {groups.map((g) => (
              <li key={g.code}>{g.name} <span className="muted">({g.status === 'open' ? 'waiting' : 'drawn'})</span>
                <button className="small" onClick={() => onOpen(g.code)}>Open</button></li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <label>Your name<input value={myName} onChange={(e) => setMyName(e.target.value)} placeholder="Asha" /></label>
      </section>
      <section>
        <h2>Start a group</h2>
        <label>Group name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Office Christmas" /></label>
        <label>Budget<input value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="₹500" /></label>
        <button className="primary" disabled={busy || !name || !myName} onClick={() => go('create')}>Create group</button>
      </section>
      <section>
        <h2>Join with a code</h2>
        <label>Code<input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="K7M2QX" maxLength={6} /></label>
        <button disabled={busy || code.length < 6 || !myName} onClick={() => go('join')}>Join group</button>
      </section>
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
      <header><span>Secret Santa, Sorted</span><button className="small" onClick={signOut}>Sign out</button></header>
      {code ? <Group code={code} onLeave={() => open(null)} /> : <Home onOpen={open} />}
    </>
  );
}

export default function App({ configured }: { configured: boolean }) {
  if (!configured) {
    return (
      <main>
        <h1>🎅 Secret Santa, Sorted</h1>
        <p>Backend not connected yet. Deploy with AWS Amplify, which generates <code>amplify_outputs.json</code>.</p>
      </main>
    );
  }
  return (
    <Authenticator>
      {({ signOut }) => <Shell signOut={signOut} />}
    </Authenticator>
  );
}
