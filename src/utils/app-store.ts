import Storage from 'expo-sqlite/kv-store';

/** UI state that should not outlive the install: the app's own data (gone on reinstall), unlike the keychain in guest.ts. */
export const appStore = {
  get: (k: string) => Storage.getItemSync(k),
  set: (k: string, v: string) => Storage.setItemSync(k, v),
};
