import { useCallback, useEffect, useRef, useState } from 'react';
import { chat, type Chat, type ChatLine } from './api';

function Bubbles({ lines, otherLabel }: { lines: ChatLine[]; otherLabel: string }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [lines.length]);
  if (lines.length === 0) return <p className="muted chat-empty">Nothing here yet. Say hello.</p>;
  return (
    <ul className="bubbles">
      {lines.map((l, i) => (
        <li key={i} className={l.from === 'me' ? 'bubble mine' : 'bubble theirs'}>
          <span className="bubble-who">{l.from === 'me' ? 'You' : otherLabel}</span>
          {l.text}
        </li>
      ))}
      <div ref={end} />
    </ul>
  );
}

/** Anonymous Santa <-> giftee chat. Has its own state so it never disturbs the group view. */
export function ChatPanel({ code }: { code: string }) {
  const [data, setData] = useState<Chat | null>(null);
  const [tab, setTab] = useState<'santa' | 'giftee'>('santa');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');

  const refresh = useCallback(async () => {
    try { setData(await chat('chat_get', { code })); } catch { /* keep the last good view */ }
  }, [code]);

  useEffect(() => {
    refresh();
    const t = setInterval(() => { if (!document.hidden) refresh(); }, 15000);
    return () => clearInterval(t);
  }, [refresh]);

  const send = async () => {
    if (!text.trim()) return;
    setSending(true);
    setErr('');
    try {
      setData(await chat('chat_send', { code, as: tab === 'santa' ? 'santa' : 'giftee', text }));
      setText('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not send');
    } finally {
      setSending(false);
    }
  };

  if (!data) return null;
  const gifteeName = data.giftee ?? 'your giftee';
  const lines = tab === 'santa' ? data.asSanta : data.asGiftee;
  const other = tab === 'santa' ? gifteeName : 'Your Secret Santa';

  return (
    <section className="panel chat">
      <h2>Secret chat</h2>
      <p className="muted">Ask questions without giving yourself away. Your Santa never sees your name, and you never see theirs.</p>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'santa'} className={tab === 'santa' ? 'on' : ''} onClick={() => setTab('santa')}>
          Ask {gifteeName}
        </button>
        <button role="tab" aria-selected={tab === 'giftee'} className={tab === 'giftee' ? 'on' : ''} onClick={() => setTab('giftee')}>
          From your Secret Santa{data.asGiftee.length > 0 ? ` (${data.asGiftee.length})` : ''}
        </button>
      </div>
      <Bubbles lines={lines} otherLabel={other} />
      {err && <p className="error" role="alert">{err}</p>}
      <div className="chat-send">
        <textarea
          rows={2}
          maxLength={300}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
          placeholder={tab === 'santa' ? `What would ${gifteeName} love?` : 'Reply to your Secret Santa…'}
          aria-label="Message"
        />
        <button className="primary" disabled={sending || !text.trim()} onClick={send}>Send</button>
      </div>
    </section>
  );
}
