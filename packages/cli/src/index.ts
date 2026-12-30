// Modified in 2026 for Concurrent (@chof64/concurrent)
import { enableCompileCache } from "@getpaseo/server/compile-cache";

enableCompileCache(process.env);
// Dynamic, so the CLI's modules compile after the cache is on.
const { runCli } = await import("./run.js");

const exitCode = await runCli(process.argv.slice(2), {
  nodeArgv: [process.argv[0] ?? "node", process.argv[1] ?? "concurrent"],
});
process.exitCode = exitCode;
