// Modified in 2027 for Concurrent (@chof64/concurrent)
import { expect, metroTest as test } from "../support/fixtures";
import { startupScenario } from "../support/helpers/startup-dsl";
import {
  chooseInstallMethod,
  closeConnection,
  copyInstallCommand,
  expectConnectButtons,
  expectInstallSteps,
  followExternalLink,
  openConnection,
} from "../support/helpers/welcome";

const BROWSER_CONNECTIONS = ["Paste invite link", "Direct connection"];
const DESKTOP_CONNECTIONS = ["Paste invite link", "Direct connection", "Remote SSH"];

test("a new user in the browser installs Paseo and connects", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const startup = await startupScenario(page).asNewUser().openRoot();
  await startup.expectsWelcomeScreen();

  await test.step("npm is the first way to install", async () => {
    await expectInstallSteps(page, "npm", [
      "Install Concurrent on your computer",
      "Start it",
      "Enable the relay to get an invite link",
    ]);
    await expectConnectButtons(page, BROWSER_CONNECTIONS);
    expect(await copyInstallCommand(page, "npm", 1)).toBe("npm install -g @chof64/concurrent-cli");
    expect(await copyInstallCommand(page, "npm", 2)).toBe("concurrent");
  });

  await test.step("Docker shows its command and links the guide", async () => {
    await chooseInstallMethod(page, "Docker");
    await expectInstallSteps(page, "docker", [
      "Set your own password, then run",
      "Use Direct connection with that password",
    ]);
    await expectConnectButtons(page, BROWSER_CONNECTIONS);
    const command = await copyInstallCommand(page, "docker", 1);
    expect(command).toContain("docker run -d --name concurrent \\\n");
    expect(command).toContain("ghcr.io/chof64/concurrent:latest");
    expect(await followExternalLink(page, /Guide/)).toBe("https://github.com/chof64/concurrent");
  });

  await test.step("the desktop app is a download", async () => {
    await chooseInstallMethod(page, "Desktop");
    await expectInstallSteps(page, "desktop", [
      "Install the app on your computer",
      "Open Settings",
      "Select your host",
      "Choose Connect a device",
    ]);
    await expectConnectButtons(page, BROWSER_CONNECTIONS);
    expect(await followExternalLink(page, "Download")).toBe("https://github.com/chof64/concurrent");
  });

  await test.step("each button opens its connection form", async () => {
    await openConnection(page, "Paste invite link");
    await expect(page.getByTestId("pair-link-input")).toBeVisible();
    await closeConnection(page);
    await openConnection(page, "Direct connection");
    await expect(page.getByTestId("direct-host-input")).toBeVisible();
    await closeConnection(page);
  });
});

test("the desktop app without its own daemon also offers Remote SSH", async ({ page }) => {
  const startup = await startupScenario(page).asNewUser().asDesktopClient().openRoot();
  await startup.expectsWelcomeScreen();

  await expectConnectButtons(page, DESKTOP_CONNECTIONS);
  await openConnection(page, "Remote SSH");
  await expect(page.getByTestId("remote-ssh-target-input")).toBeVisible();
});
