// Modified in 2026 for Concurrent (@chof64/concurrent)
import { describe, expect, it } from "vitest";
import {
  buildInternalLink,
  buildInternalLinkRoute,
  isPaseoInternalLinkTarget,
  parseInternalLink,
  type PaseoInternalLinkTarget,
} from "./internal-link.js";

describe("internal links", () => {
  it("round-trips agent, workspace, and static top-level targets", () => {
    const cases: Array<{ target: PaseoInternalLinkTarget; link: string; route: string }> = [
      {
        target: { kind: "agent", serverId: "server/main", agentId: "agent 123" },
        link: "concurrent://h/server%2Fmain/agent/agent%20123",
        route: "/h/server%2Fmain/agent/agent%20123",
      },
      {
        target: { kind: "workspace", serverId: "srv-1", workspaceId: "ws-42" },
        link: "concurrent://h/srv-1/workspace/ws-42",
        route: "/h/srv-1/workspace/ws-42",
      },
      {
        target: { kind: "route", route: "/settings" },
        link: "concurrent://settings",
        route: "/settings",
      },
      {
        target: { kind: "route", route: "/settings/general" },
        link: "concurrent://settings/general",
        route: "/settings/general",
      },
      {
        target: { kind: "route", route: "/settings/notifications" },
        link: "concurrent://settings/notifications",
        route: "/settings/notifications",
      },
      {
        target: { kind: "route", route: "/sessions" },
        link: "concurrent://sessions",
        route: "/sessions",
      },
      {
        target: { kind: "route", route: "/schedules" },
        link: "concurrent://schedules",
        route: "/schedules",
      },
      {
        target: { kind: "route", route: "/open-project" },
        link: "concurrent://open-project",
        route: "/open-project",
      },
      {
        target: { kind: "route", route: "/new" },
        link: "concurrent://new",
        route: "/new",
      },
    ];

    for (const entry of cases) {
      expect(buildInternalLink(entry.target)).toBe(entry.link);
      expect(buildInternalLinkRoute(entry.target)).toBe(entry.route);
      expect(parseInternalLink(entry.link)).toEqual(entry.target);
      expect(
        parseInternalLink(entry.link.replace("concurrent://", "paseo://")),
        "Paseo links are not internal links",
      ).toBeNull();
      expect(isPaseoInternalLinkTarget(entry.target)).toBe(true);
    }
  });

  it("normalizes uppercase scheme, host, trailing slashes, and settings section casing", () => {
    expect(parseInternalLink("CONCURRENT://SETTINGS/GENERAL/")).toEqual({
      kind: "route",
      route: "/settings/general",
    });
    expect(parseInternalLink("CONCURRENT://SESSIONS/")).toEqual({
      kind: "route",
      route: "/sessions",
    });
    expect(parseInternalLink("CONCURRENT://H/srv-1/agent/a-1")).toEqual({
      kind: "agent",
      serverId: "srv-1",
      agentId: "a-1",
    });
  });

  it("rejects Electron bundle origin, pairing links, query/hash mutations, and unknown routes", () => {
    const rejected = [
      "concurrent://app/",
      "concurrent://app/h/srv/agent/a1",
      "concurrent://app/settings",
      "concurrent://pair#offer=abc",
      "concurrent://pair#connect=abc",
      "concurrent://pair",
      "concurrent://h/srv/agent/a1?message=hello",
      "concurrent://h/srv/agent/a1#frag",
      "concurrent://h/srv/agent/a1/extra",
      "concurrent://h/srv/workspace/ws1?open=terminal:t1",
      "concurrent://h/srv/unknown/id",
      "concurrent://h/srv",
      "concurrent://settings/unknown-section",
      "concurrent://settings/general/extra",
      "concurrent://new?dir=/tmp",
      "concurrent://sessions/extra",
      "concurrent://unknown",
      "concurrent://user@settings",
      "concurrent://settings:8080",
      "https://h/srv/agent/a1",
      "concurrent://h/%E0%A4%A/agent/a1",
      "not-a-url",
    ];

    for (const candidate of rejected) {
      expect(parseInternalLink(candidate), `expected null for ${candidate}`).toBeNull();
    }
  });

  it("validates runtime target payloads with isPaseoInternalLinkTarget", () => {
    expect(isPaseoInternalLinkTarget(null)).toBe(false);
    expect(isPaseoInternalLinkTarget({})).toBe(false);
    expect(isPaseoInternalLinkTarget({ kind: "agent", serverId: "", agentId: "a" })).toBe(false);
    expect(isPaseoInternalLinkTarget({ kind: "workspace", serverId: "s", workspaceId: " " })).toBe(
      false,
    );
    expect(isPaseoInternalLinkTarget({ kind: "route", route: "/pair" })).toBe(false);
    expect(isPaseoInternalLinkTarget({ kind: "route", route: "/settings/evil" })).toBe(false);
  });
});
