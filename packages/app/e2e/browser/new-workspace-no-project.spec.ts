// Modified in 2026 for Concurrent (@chof64/concurrent)
import { expect, test } from "../support/fixtures";
import { gotoAppShell } from "../support/helpers/app";
import { type IsolatedHostDaemon } from "../support/helpers/isolated-host-daemon";
import { openNewWorkspaceComposer } from "../support/helpers/new-workspace";
import {
  chooseProjectOption,
  expectInNoProjectGroup,
  expectNewWorkspaceProject,
  expectNewWorkspaceWithNoProject,
  expectNoProjectPinnedFirst,
  expectUserMessage,
  openProjectPicker,
  openWorkspaceFromSidebar,
  sendNewWorkspacePrompt,
  startWorkspaceFromNoProjectGroup,
  startWorkspaceWithShortcut,
} from "../support/helpers/no-project";
import { seedWorkspace, type SeededWorkspace } from "../support/helpers/seed-client";
import { getServerId } from "../support/helpers/server-id";
import { buildNewWorkspaceRoute } from "../../src/utils/host-routes";

// The first journey starts from a host with no project at all, so this spec gets a daemon of its
// own that no other spec adds projects to.
test.use({ e2eDaemonEnvironment: { CONCURRENT_E2E_SUITE: "new-workspace-no-project" } });

test.describe("Starting a workspace with no project", () => {
  test.describe.configure({ timeout: 240_000 });

  let project: SeededWorkspace | null = null;

  test.afterEach(async () => {
    await project?.cleanup();
    project = null;
  });

  test("starts from an empty Home, the No project '+', Ctrl+N and the Project picker", async ({
    page,
  }) => {
    const first =
      await test.step("With no project, Home is ready to send and the workspace lands under No project", async () => {
        await gotoAppShell(page);
        await expectNewWorkspaceWithNoProject(page);
        const created = await sendNewWorkspacePrompt(page, "Sketch a parser");
        await expectInNoProjectGroup(page, created);
        return created;
      });

    await test.step("The workspace and its first prompt are still there after a reload", async () => {
      await page.reload();
      await expectInNoProjectGroup(page, first);
      await expectUserMessage(page, "Sketch a parser");
    });

    await test.step("The No project '+' opens New workspace with No project", async () => {
      await startWorkspaceFromNoProjectGroup(page);
      await expectNewWorkspaceWithNoProject(page);
    });

    await test.step("Ctrl+N from a workspace with no project opens New workspace with No project", async () => {
      await openWorkspaceFromSidebar(page, first);
      await startWorkspaceWithShortcut(page);
      await expect(page).toHaveURL(/noProject=1/);
      await expectNewWorkspaceWithNoProject(page);
    });

    project = await seedWorkspace({ repoPrefix: "no-project-creation-" });
    const seeded = project;

    await test.step("With a project, New workspace keeps choosing the project", async () => {
      await page.goto(buildNewWorkspaceRoute({ serverId: getServerId() }));
      await expectNewWorkspaceProject(page, seeded.projectDisplayName);
      await openNewWorkspaceComposer(page, seeded);
      await expectNewWorkspaceProject(page, seeded.projectDisplayName);
      await expect(page.getByTestId("workspace-create-isolation-trigger")).toBeVisible();
    });

    await test.step("No project sits first in the Project picker and starts a workspace", async () => {
      const options = await openProjectPicker(page);
      await expectNoProjectPinnedFirst(page, options);
      await chooseProjectOption(options, "No project");
      await expectNewWorkspaceWithNoProject(page);
      const second = await sendNewWorkspacePrompt(page, "Draft release notes");
      await expectInNoProjectGroup(page, second);
    });
  });
});
