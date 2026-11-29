// Auto-saved drafts: whatever is typed into a form that is not finished yet (a new letter,
// a new countdown, an item not yet added) is kept with the account's settings as you type,
// so it is still there after closing the form, a refresh, or on another device.
// clear() removes it once the item is really added (or the draft is thrown away).
import { useCallback, useRef } from 'react';
import { useData } from '../store/data';

type Drafts = Record<string, unknown>;
const draftsOf = (prefs: Record<string, unknown> | undefined) => (prefs?.drafts as Drafts | undefined) ?? {};

export function useDraft<T extends object>(key: string, initial: T): [T, (p: Partial<T>) => void, () => void, boolean] {
  const saved = useData((s) => draftsOf(s.prefs as Record<string, unknown>)[key] as Partial<T> | undefined);
  const value = saved ? ({ ...initial, ...saved } as T) : initial;
  const first = useRef(initial);
  first.current = initial;
  const update = useCallback((p: Partial<T>) => {
    useData.setState((s) => {
      const prefs = (s.prefs ?? {}) as Record<string, unknown>;
      const drafts = { ...draftsOf(prefs) };
      const next = { ...(drafts[key] as object | undefined), ...p };
      // back to an empty form: no draft to keep
      if (JSON.stringify({ ...first.current, ...next }) === JSON.stringify(first.current)) delete drafts[key];
      else drafts[key] = next;
      return { prefs: { ...prefs, drafts } };
    });
  }, [key]);
  const clear = useCallback(() => {
    useData.setState((s) => {
      const prefs = (s.prefs ?? {}) as Record<string, unknown>;
      const drafts = { ...draftsOf(prefs) };
      if (!(key in drafts)) return {};
      delete drafts[key];
      return { prefs: { ...prefs, drafts } };
    });
  }, [key]);
  return [value, update, clear, !!saved];
}

/** True when a draft is waiting under this key (to say "Continue your draft"). */
export const useHasDraft = (key: string) => useData((s) => key in draftsOf(s.prefs as Record<string, unknown>));
