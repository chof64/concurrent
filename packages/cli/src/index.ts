// Modified in 2027 for Concurrent (@chof64/concurrent)
import { enableCompileCache } from "@chof64/concurrent-server/compile-cache";

enableCompileCache(process.env);
// Dynamic, so the CLI's modules compile after the cache is on.
const { runCli } = await import("./run.js");

const exitCode = await runCli(process.argv.slice(2), {
  nodeArgv: [process.argv[0] ?? "node", process.argv[1] ?? "concurrent"],
});
process.exitCode = exitCode;
