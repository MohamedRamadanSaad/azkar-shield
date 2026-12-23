/**
 * Runs when the page is left: hidden (the tab pages stay built, shell/KeptTabs) or thrown away.
 * For what must not wait open behind another page: sheets, hints, a flash.
 */
import { useEffect, useRef } from 'react';

export function useOnHide(run: () => void): void {
  const ref = useRef(run);
  ref.current = run;
  useEffect(() => () => ref.current(), []);
}
