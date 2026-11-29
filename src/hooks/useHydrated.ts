"use client";

import { useEffect, useState } from "react";

/**
 * `false` during SSR and the first client render, `true` once React has hydrated.
 * Used to keep auth forms disabled until their submit handlers are attached —
 * otherwise an early click performs a native GET submit and leaks the password
 * into the URL.
 */
export function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}
