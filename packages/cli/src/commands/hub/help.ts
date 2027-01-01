// Modified in 2026 for Concurrent (@chof64/concurrent)
import type { Command } from "commander";

const resolutionHelp =
  "\nHub origin precedence: command origin/--hub, CONCURRENT_HUB_URL, active stored login, then https://hub.concurrent.invalid.\nCredential precedence: --api-key, CONCURRENT_HUB_API_KEY, then a stored login for the exact resolved origin.\n";

export function addHubResolutionHelp(command: Command): Command {
  return command.addHelpText("after", resolutionHelp);
}
