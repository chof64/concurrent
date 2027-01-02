import { describe, expect, it } from "vitest";
import * as native from "./index.native";
import * as web from "./index.web";

describe("chat rail capability", () => {
  it("offers the chat outline on web only", () => {
    expect(web.CHAT_OUTLINE_SUPPORTED).toBe(true);
    expect(native.CHAT_OUTLINE_SUPPORTED).toBe(false);
  });

  it("adds no wrapper where the outline is unsupported", () => {
    const child = "child";
    expect(native.ChatColumnRailSurface({ serverId: "srv-1", children: child })).toBe(child);
  });
});
