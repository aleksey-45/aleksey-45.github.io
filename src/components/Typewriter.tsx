import { useEffect, useState } from 'react';

const TYPE_INTERVAL = 180;
const HOLD_MS = 900;
const START_DELAY = 1000;
const DELETE_INTERVAL = 30;
const BETWEEN_MS = 400;

export default function Typewriter({ text }: { text: string }) {
  const phrases = text.split('\n').filter(Boolean);
  const lastPhrase = phrases[phrases.length - 1] ?? text;
  const [state, setState] = useState({ idx: 0, shown: 0 });

  useEffect(() => {
    if (!phrases.length) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setState({ idx: phrases.length - 1, shown: lastPhrase.length });
      return undefined;
    }

    if (phrases.length === 1) {
      const only = phrases[0];
      let i = 0;
      setState({ idx: 0, shown: 0 });
      const timer = window.setInterval(() => {
        i += 1;
        setState({ idx: 0, shown: i });
        if (i >= only.length) window.clearInterval(timer);
      }, TYPE_INTERVAL);
      return () => window.clearInterval(timer);
    }

    let cancelled = false;
    let timer = 0;
    let idx = 0;
    let pos = 0;
    setState({ idx: 0, shown: 0 });

    const typeNext = () => {
      if (cancelled) return;
      const phrase = phrases[idx];
      pos += 1;
      setState({ idx, shown: pos });
      if (pos < phrase.length) {
        timer = window.setTimeout(typeNext, TYPE_INTERVAL);
      } else if (idx < phrases.length - 1) {
        timer = window.setTimeout(erase, HOLD_MS);
      }
      // Last phrase stays on screen.
    };

    const erase = () => {
      if (cancelled) return;
      pos -= 1;
      setState({ idx, shown: Math.max(0, pos) });
      if (pos > 0) {
        timer = window.setTimeout(erase, DELETE_INTERVAL);
      } else {
        idx += 1;
        timer = window.setTimeout(typeNext, BETWEEN_MS);
      }
    };

    timer = window.setTimeout(typeNext, START_DELAY);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [text]);

  const current = phrases[state.idx] ?? lastPhrase;
  return (
    <p className="hero__line" aria-label={current}>
      {current.slice(0, state.shown)}
      <span className="hero__caret" aria-hidden="true">_</span>
    </p>
  );
}
