import { describe, expect, it } from "vitest";
import { analyticsSource, shouldTrack } from "./analytics";
import {
  analyticsDay,
  normalizeAnalyticsSource,
  parseAnalyticsDays,
  validateAnalyticsEvent,
} from "../../functions/_lib/analytics.js";

describe("analytics source buckets", () => {
  it("prefers utm_source and never needs the full referrer", () => {
    expect(analyticsSource("?utm_source=facebook", "https://www.google.com/")).toBe("facebook");
    expect(analyticsSource("", "https://forum.gamer.com.tw/C.php?bsn=77414")).toBe("bahamut");
    expect(analyticsSource("", "https://www.threads.com/@someone")).toBe("threads");
    expect(analyticsSource("", "")).toBe("direct");
    expect(analyticsSource("?utm_source=newsletter-2027", "")).toBe("other");
  });

  it("tracks only production hosts and respects Do Not Track", () => {
    expect(shouldTrack("mhnice.pages.dev", null)).toBe(true);
    expect(shouldTrack("taishihwei.github.io", null)).toBe(true);
    expect(shouldTrack("localhost", null)).toBe(false);
    expect(shouldTrack("mhnice.pages.dev", "1")).toBe(false);
  });
});

describe("analytics event validation", () => {
  it("accepts allowlisted dimensions and buckets arbitrary sources", () => {
    expect(
      validateAnalyticsEvent({
        event: "apply_community_build",
        view: "community",
        locale: "zh",
        source: "https://www.facebook.com/groups/example",
      }),
    ).toEqual({
      value: {
        event: "apply_community_build",
        view: "community",
        locale: "zh",
        source: "facebook",
      },
    });
    expect(normalizeAnalyticsSource("some-new-channel")).toBe("other");
  });

  it("rejects free-form events, views and locales", () => {
    expect(validateAnalyticsEvent({ event: "click", view: "community", locale: "zh" }).error).toBe(
      "invalid_event",
    );
    expect(validateAnalyticsEvent({ event: "tab_view", view: "admin", locale: "zh" }).error).toBe(
      "invalid_view",
    );
    expect(validateAnalyticsEvent({ event: "tab_view", view: "community", locale: "ko" }).error).toBe(
      "invalid_locale",
    );
  });

  it("uses Taiwan calendar days and clamps summary ranges", () => {
    expect(analyticsDay(new Date("2027-01-01T16:30:00.000Z"))).toBe("2027-01-02");
    expect(parseAnalyticsDays(new URLSearchParams("days=7"))).toBe(7);
    expect(parseAnalyticsDays(new URLSearchParams("days=999"))).toBe(90);
    expect(parseAnalyticsDays(new URLSearchParams(""))).toBe(30);
  });
});
