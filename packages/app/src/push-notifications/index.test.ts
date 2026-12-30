import { describe, expect, it } from "vitest";
import * as defaultPush from "./index";
import * as webPush from "./index.web";

describe("push notifications platform capability", () => {
  it("disables push notifications on web targets", () => {
    expect(defaultPush.supportsPushNotifications).toBe(false);
    expect(webPush.supportsPushNotifications).toBe(false);
  });
});
