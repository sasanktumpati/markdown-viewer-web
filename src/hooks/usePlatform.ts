import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const getSnapshot = () => /Mac/i.test(navigator.platform);
const getServerSnapshot = () => false;

export function useIsMac(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
