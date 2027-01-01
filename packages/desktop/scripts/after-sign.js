// Modified in 2026 for Concurrent (@chof64/concurrent)
const path = require("node:path");

const { smokePackagedDesktopApp } = require("../e2e/packaged-app-smoke.js");

const EXECUTABLE_NAME = "Concurrent";

exports.default = async function afterSign(context) {
  if (
    process.env.CONCURRENT_DESKTOP_SMOKE !== "1" ||
    process.env.CONCURRENT_MAC_ADHOC_SIGN === "1"
  ) {
    return;
  }

  if (context.electronPlatformName !== "darwin") {
    return;
  }

  await smokePackagedDesktopApp({
    appPath: path.join(context.appOutDir, `${EXECUTABLE_NAME}.app`),
  });
};
