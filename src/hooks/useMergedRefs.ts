import type { Ref } from "react";
import { useCallback, useRef } from "react";

const assignRef = <T>(ref: Ref<T> | undefined, value: T | null) => {
  if (!ref) {
    return;
  }

  if (typeof ref === "function") {
    ref(value);
    return;
  }

  ref.current = value;
};

export function useMergedRefs<T>(...refs: Array<Ref<T> | undefined>) {
  const refsRef = useRef(refs);
  refsRef.current = refs;

  return useCallback((value: T | null) => {
    for (const ref of refsRef.current) {
      assignRef(ref, value);
    }
  }, []);
}
