import { useEffect, useState } from 'react';

/** What is typed, trimmed, once the typing pauses: a search asks then, not per keystroke. */
export function useRested(text: string) {
  const [rested, setRested] = useState(text.trim());
  useEffect(() => {
    const timer = setTimeout(() => setRested(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);
  return rested;
}
