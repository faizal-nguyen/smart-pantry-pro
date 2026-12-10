import { useEffect, useRef, useState } from 'react';
import type { SetURLSearchParams } from 'react-router-dom';

/** Typing pause before a search (PRP V11-03, section 8). Value to confirm on the test iPhone. */
export const LIBRARY_SEARCH_DELAY_MS = 300;

/**
 * The field follows each key; the request and the URL follow the pause. A URL changed elsewhere (link,
 * back button) refills the field and settles at once, so an older search is never written back.
 */
export function useLibrarySearch(search: string, setParams: SetURLSearchParams) {
  const [text, setText] = useState(search);
  const [settled, setSettled] = useState(search);
  const written = useRef(search);
  // setParams changes with every URL: kept apart so that only a new settled value writes the URL.
  const write = useRef(setParams);
  useEffect(() => { write.current = setParams; }, [setParams]);
  useEffect(() => {
    if (text === settled) return;
    const timer = window.setTimeout(() => setSettled(text), LIBRARY_SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text, settled]);
  useEffect(() => {
    if (search === written.current) return;
    written.current = search;
    setText(search);
    setSettled(search);
  }, [search]);
  useEffect(() => {
    if (settled === written.current) return;
    written.current = settled;
    write.current(previous => {
      const next = new URLSearchParams(previous);
      if (settled) next.set('search', settled); else next.delete('search');
      return next;
    }, { replace: true });
  }, [settled]);
  return { text, setText, searched: text === search ? search : settled };
}
