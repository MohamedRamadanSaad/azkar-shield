/** Whether this install is a test build (newer than production): see domain/appUpdate isTestBuild. */
import { useEffect, useState } from 'react';
import { isTestBuild } from '../domain/appUpdate';
import { fetchUpdateConfig, installedBuild } from '../services/appUpdate';

export function useTestBuild(): boolean {
  const [test, setTest] = useState(false);
  useEffect(() => {
    let alive = true;
    const build = installedBuild();
    if (build === null) return;
    fetchUpdateConfig()
      .then((config) => alive && setTest(isTestBuild(build, config)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return test;
}
