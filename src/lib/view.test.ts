import { describe, expect, it } from "vitest";
import { resolveInitialView } from "./view";

describe("resolveInitialView", () => {
  it("lands on community builds on a fresh open", () => {
    expect(
      resolveInitialView({
        hasSharedBuild: false,
        hash: "",
        ownHash: null,
        storedView: null,
      }),
    ).toBe("community");
  });

  it("opens the builder for a foreign shared #b= link", () => {
    expect(
      resolveInitialView({
        hasSharedBuild: true,
        hash: "#b=someone-elses-build",
        ownHash: "#b=my-own-build",
        storedView: "community",
      }),
    ).toBe("builder");
  });

  it("restores the last tab when the #b= hash is our own synced one", () => {
    // Regression guard (2026-12-31): reload / home-screen launch after
    // editing a build must not be mistaken for an external share.
    expect(
      resolveInitialView({
        hasSharedBuild: true,
        hash: "#b=my-own-build",
        ownHash: "#b=my-own-build",
        storedView: "community",
      }),
    ).toBe("community");
    expect(
      resolveInitialView({
        hasSharedBuild: true,
        hash: "#b=my-own-build",
        ownHash: "#b=my-own-build",
        storedView: "monsters",
      }),
    ).toBe("monsters");
  });

  it("lets an explicit deep link win over the stored tab", () => {
    expect(
      resolveInitialView({
        hasSharedBuild: true,
        hash: "#b=my-own-build",
        ownHash: "#b=my-own-build",
        storedView: "community",
        requestedView: "monsters",
      }),
    ).toBe("monsters");
  });

  it("falls back to community for an unknown stored view", () => {
    expect(
      resolveInitialView({
        hasSharedBuild: false,
        hash: "",
        ownHash: null,
        storedView: "not-a-view",
      }),
    ).toBe("community");
  });
});
