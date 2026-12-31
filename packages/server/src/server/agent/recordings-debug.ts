// Modified in 2026 for Concurrent (@chof64/concurrent)
import { resolve } from "path";
import { readProductEnv } from "../product-env.js";

function isTruthyEnv(value: string | undefined): boolean {
  const normalized = (value ?? "").trim().toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "yes" || normalized === "on";
}

export function isPaseoDictationDebugEnabled(): boolean {
  return isTruthyEnv(readProductEnv(process.env, "DICTATION_DEBUG"));
}

export function resolveRecordingsDebugDir(explicitEnvVarName: string): string | null {
  const explicit = process.env[explicitEnvVarName];
  if (explicit && explicit.trim()) {
    return resolve(explicit.trim());
  }

  if (!isPaseoDictationDebugEnabled()) {
    return null;
  }

  return resolve(process.cwd(), ".debug/recordings");
}
