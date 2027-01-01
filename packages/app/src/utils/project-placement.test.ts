// Modified in 2027 for Concurrent (@chof64/concurrent)
import { describe, expect, it } from "vitest";
import { deriveProjectPlacementFromCwd, resolveProjectPlacement } from "./project-placement";

describe("project-placement", () => {
  it("derives fallback placement from cwd", () => {
    const placement = deriveProjectPlacementFromCwd("/Users/test/repo");

    expect(placement.projectKey).toBe("/Users/test/repo");
    expect(placement.projectName).toBe("repo");
    expect(placement.checkout.cwd).toBe("/Users/test/repo");
    expect(placement.checkout.isGit).toBe(false);
  });

  it("uses a worktree checkout path as-is instead of sniffing the Paseo worktree marker", () => {
    const placement = deriveProjectPlacementFromCwd("/Users/test/repo/.paseo/worktrees/feature-x");

    expect(placement.projectKey).toBe("/Users/test/repo/.paseo/worktrees/feature-x");
    expect(placement.projectName).toBe("feature-x");
    expect(placement.checkout.cwd).toBe("/Users/test/repo/.paseo/worktrees/feature-x");
  });

  it("prefers an existing placement when present", () => {
    const existing = {
      projectKey: "remote:github.com/acme/repo",
      projectName: "acme/repo",
      checkout: {
        cwd: "/Users/test/repo",
        isGit: true as const,
        currentBranch: "main",
        remoteUrl: "https://github.com/acme/repo.git",
        worktreeRoot: "/Users/test/repo",
        isPaseoOwnedWorktree: false as const,
        mainRepoRoot: null,
      },
    };

    const resolved = resolveProjectPlacement({
      projectPlacement: existing,
      cwd: "/Users/test/repo",
    });

    expect(resolved).toBe(existing);
  });

  it("keeps an agent whose workspace belongs to no project without a project", () => {
    expect(
      resolveProjectPlacement({
        projectPlacement: null,
        cwd: "/home/me/.paseo/workspaces/scratch",
      }),
    ).toBeNull();
  });
});
