export const REPOSITORY = "https://github.com/collaboratory/emitterware";
const BRANCH = "main";

export const sourceURL = (path) => `${REPOSITORY}/blob/${BRANCH}/${path}`;

/** The path within the repository that a GitHub link leads to, or undefined. */
export function repositoryPath(url) {
  const [, path] = url.match(new RegExp(`^${REPOSITORY}/(?:blob|tree)/${BRANCH}/([^#]*)`)) ?? [];
  return path;
}
