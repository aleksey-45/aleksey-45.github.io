import { useEffect, useState } from 'react';

export default function Typewriter({ text }: { text: string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setShown(text.length);
      return undefined;
    }
    let i = 0;
    const timer = window.setInterval(() => {
      i += 1;
      setShown(i);
      if (i >= text.length) window.clearInterval(timer);
    }, 180);
    return () => window.clearInterval(timer);
  }, [text]);
  return (
    <p className="hero__line" aria-label={text}>
      {text.slice(0, shown)}
      <span className="hero__caret" aria-hidden="true">_</span>
    </p>
  );
}
