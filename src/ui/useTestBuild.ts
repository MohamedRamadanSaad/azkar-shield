/** Whether this install is a test build (newer than production): see domain/appUpdate isTestBuild. */
import { useEffect, useState } from 'react';
import { isTestBuild } from '../domain/appUpdate';
import { fetchUpdateConfig, installedBuild } from '../services/appUpdate';

/** `ask` false: nothing is asked, and it is not one. */
export function useTestBuild(ask = true): boolean {
  const [test, setTest] = useState(false);
  useEffect(() => {
    if (!ask) return undefined;
    let alive = true;
    const build = installedBuild();
    if (build === null) return undefined;
    fetchUpdateConfig()
      .then((config) => alive && setTest(isTestBuild(build, config)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [ask]);
  return test;
}
