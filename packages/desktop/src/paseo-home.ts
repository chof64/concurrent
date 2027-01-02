// Modified in 2027 for Concurrent (@chof64/concurrent)
import { resolvePaseoHome } from "@chof64/concurrent-server/daemon-files";
import { loginShellEnv } from "./login-shell-env.js";

/** The user's shell startup files can set `CONCURRENT_HOME`, so the home is known only after them. */
export async function getPaseoHome(): Promise<string> {
  return resolvePaseoHome(await loginShellEnv.whenReady());
}
