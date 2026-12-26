/**
 * The academies' word to a student while he is in the app: asked for when it opens and when he comes back to it,
 * and the cup he has not seen yet (services/academyAlerts).
 */
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import type { AcademyAlert } from '../../domain/academy';
import { academyCups, checkAcademyAlerts, keepAcademyAlerts } from '../../services/academyAlerts';
import { useAcademy } from '../academy/store';

/** Coming back within this long asks nothing. */
const REST_MS = 5 * 60_000;

export function useAcademyWords(on: boolean): AcademyAlert | null {
  const { api, session, ready } = useAcademy();
  const token = on && !api.demo ? session?.token : undefined;
  useEffect(() => {
    if (on) void academyCups.load();
  }, [on]);
  useEffect(() => {
    if (!on || !ready || api.demo) return;
    void keepAcademyAlerts(!!token);
    if (!token) return;
    let at = Date.now();
    void checkAcademyAlerts(true, api);
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || Date.now() - at < REST_MS) return;
      at = Date.now();
      void checkAcademyAlerts(true, api);
    });
    return () => sub.remove();
  }, [on, ready, api, token]);
  const cups = useSyncExternalStore(academyCups.subscribe, academyCups.get, academyCups.get);
  return on ? (cups[0] ?? null) : null;
}
