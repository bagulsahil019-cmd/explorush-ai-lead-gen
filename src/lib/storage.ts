import type { DemoState } from "@/types";

const STORAGE_KEY = "explorush_demo_state_v1";
export const DEMO_SCHEMA_VERSION = 1;

export function loadDemoState(): DemoState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DemoState;
    if (!parsed || parsed.version !== DEMO_SCHEMA_VERSION) return null;
    if (!Array.isArray(parsed.prospects) || !Array.isArray(parsed.campaigns)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveDemoState(state: DemoState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota / privacy mode failures gracefully
  }
}

export function clearDemoState(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
