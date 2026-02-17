"use client";

import type { JSX } from "react";
import { useEffect } from "react";

export function ReactScan(): JSX.Element | null {
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") {
      return;
    }

    let cancelled = false;

    const loadReactScan = async () => {
      const { scan } = await import("react-scan");
      if (cancelled) {
        return;
      }

      scan({ enabled: true });
    };

    loadReactScan().catch((error) => {
      console.error("Failed to load react-scan:", error);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
