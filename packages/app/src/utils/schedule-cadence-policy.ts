// Modified in 2027 for Concurrent (@chof64/concurrent)
import type { ScheduleCadence } from "@chof64/concurrent-protocol/schedule/types";

type CronCadence = Extract<ScheduleCadence, { type: "cron" }>;

export function nextCronCadence(
  current: ScheduleCadence,
  expression: string,
  deviceTimeZone: string,
): CronCadence {
  if (current.type === "cron") {
    return { type: "cron", expression, timezone: current.timezone ?? "UTC" };
  }
  return { type: "cron", expression, timezone: deviceTimeZone };
}
