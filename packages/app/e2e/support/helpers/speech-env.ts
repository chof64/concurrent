// Modified in 2026 for Concurrent (@chof64/concurrent)
const LOCAL_SPEECH_ENV_KEYS = [
  "CONCURRENT_LOCAL_MODELS_DIR",
  "CONCURRENT_DICTATION_LOCAL_STT_MODEL",
  "CONCURRENT_VOICE_LOCAL_STT_MODEL",
  "CONCURRENT_VOICE_LOCAL_TTS_MODEL",
  "CONCURRENT_VOICE_LOCAL_TTS_SPEAKER_ID",
  "CONCURRENT_VOICE_LOCAL_TTS_SPEED",
] as const;

const DISABLED_E2E_SPEECH_ENV = {
  CONCURRENT_DICTATION_ENABLED: "0",
  CONCURRENT_VOICE_MODE_ENABLED: "0",
  CONCURRENT_DICTATION_STT_PROVIDER: "openai",
  CONCURRENT_VOICE_TURN_DETECTION_PROVIDER: "openai",
  CONCURRENT_VOICE_STT_PROVIDER: "openai",
  CONCURRENT_VOICE_TTS_PROVIDER: "openai",
} as const;

export function withDisabledE2ESpeechEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  // Default app E2E does not cover speech flows; keep restarts from starting
  // background local-model downloads for unrelated tests.
  const next: NodeJS.ProcessEnv = {
    ...env,
    ...DISABLED_E2E_SPEECH_ENV,
  };

  for (const key of LOCAL_SPEECH_ENV_KEYS) {
    delete next[key];
  }

  return next;
}
