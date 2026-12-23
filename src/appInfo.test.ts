import { describe, expect, it } from "vitest";
import { APP_NAME, APP_STAGE } from "./appInfo";

describe("app scaffold", () => {
  it("exposes application metadata", () => {
    expect(APP_NAME).toBe("Sumire ─ UFOTW CSV Local Generator");
    expect(APP_STAGE).toContain("Stage 1");
  });
});
