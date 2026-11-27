/**
 * Data transfer between the earlier test install and this app, over deep links.
 * - In the app: a link `muslimshield://import?d=…` asks to replace this
 *   install's data with the one sent; on yes it is imported.
 * - In the legacy build: `azkarshieldlegacy://export` (sent by the new app's
 *   Settings button) makes it send its data straight back.
 */
import { useCallback, useEffect, useRef } from 'react';
import { Alert, Linking } from 'react-native';
import { LEGACY_TRANSFER } from '../config';
import { EXPORT_REQUEST_URL, backupDays, importUrl, isExportRequest, readImportUrl } from '../domain/backup';
import { useApp } from '../state/AppState';
import { useUi } from './useUi';

/** Actions behind the Settings transfer button. */
export function useDataTransfer() {
  const { exportBackup } = useApp();

  /** Legacy build: hands this install's data to the new app. */
  const sendToNewApp = useCallback(async (): Promise<boolean> => {
    try {
      await Linking.openURL(importUrl(await exportBackup()));
      return true;
    } catch {
      return false;
    }
  }, [exportBackup]);

  /** New app: asks the legacy build to send its data. */
  const requestFromOldApp = useCallback(async (): Promise<boolean> => {
    try {
      await Linking.openURL(EXPORT_REQUEST_URL);
      return true;
    } catch {
      return false;
    }
  }, []);

  return { sendToNewApp, requestFromOldApp };
}

/** Listens for transfer links for the whole life of the app (mounted once, in the shell). */
export function useTransferLinks() {
  const { importBackup } = useApp();
  const { sendToNewApp } = useDataTransfer();
  const { t } = useUi();
  const tr = t.transfer;

  const handle = useCallback(
    (url: string | null | undefined) => {
      if (!url) return;
      if (LEGACY_TRANSFER) {
        if (isExportRequest(url)) void sendToNewApp();
        return;
      }
      const backup = readImportUrl(url);
      if (!backup) return;
      Alert.alert(tr.confirmTitle, tr.confirmText(backupDays(backup)), [
        { text: tr.cancel, style: 'cancel' },
        {
          text: tr.confirm,
          onPress: () => {
            importBackup(backup)
              .then(() => Alert.alert(tr.doneTitle, tr.doneText))
              .catch(() => Alert.alert(tr.failTitle, tr.failText));
          },
        },
      ]);
    },
    [importBackup, sendToNewApp, tr],
  );

  // The latest handler, so the link that opened the app is read only once
  // even though the handler changes with the language and the data.
  const latest = useRef(handle);
  latest.current = handle;
  useEffect(() => {
    Linking.getInitialURL?.().then((url) => latest.current(url)).catch(() => undefined);
    const sub = Linking.addEventListener?.('url', ({ url }) => latest.current(url));
    return () => sub?.remove();
  }, []);
}
