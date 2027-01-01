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
 * A foreign #b= link still opens the builder. With neither, the landing
 * page is the community builds.
 */
export function resolveInitialView(input: {
  hasSharedBuild: boolean;
  hash: string;
  ownHash: string | null;
  storedView: string | null;
}): View {
  if (input.hasSharedBuild && input.hash !== input.ownHash) return "builder";
  if (input.storedView && (VIEWS as string[]).includes(input.storedView)) {
    return input.storedView as View;
  }
  return "community";
}
