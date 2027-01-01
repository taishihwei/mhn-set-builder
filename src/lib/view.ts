export type View =
  | "builder"
  | "monsters"
  | "weapons"
  | "skills"
  | "driftstones"
  | "community"
  | "about";

export const VIEWS: View[] = [
  "builder",
  "monsters",
  "weapons",
  "skills",
  "driftstones",
  "community",
  "about",
];

/**
 * Decide which tab a fresh load lands on.
 *
 * A #b= hash we synced ourselves (reload / home-screen shortcut captured
 * after editing a build) is not a shared link: restore the last view.
 * A foreign #b= link still opens the builder. An explicit ?view= deep
 * link wins over the stored tab. With none of those, the landing page is
 * the community builds.
 */
export function resolveInitialView(input: {
  hasSharedBuild: boolean;
  hash: string;
  ownHash: string | null;
  storedView: string | null;
  requestedView?: View | null;
}): View {
  if (input.hasSharedBuild && input.hash !== input.ownHash) return "builder";
  if (input.requestedView) return input.requestedView;
  if (input.storedView && (VIEWS as string[]).includes(input.storedView)) {
    return input.storedView as View;
  }
  return "community";
}
