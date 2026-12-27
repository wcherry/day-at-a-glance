/// <reference types="vite/client" />

// Set by the Dockerfile. Both are empty in a build made outside an image.
const version = import.meta.env.VITE_APP_VERSION?.trim();
const commit = import.meta.env.VITE_BUILD_COMMIT?.trim().slice(0, 7);

/** For example "v1.0.42 (a1b2c3d)", or "Development build" when there is no version. */
export const VERSION_LABEL = [
  version ? `v${version}` : 'Development build',
  commit && `(${commit})`,
].filter(Boolean).join(' ');
