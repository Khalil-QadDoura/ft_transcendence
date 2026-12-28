import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, parse } from "node:path";
import type { Plugin } from "vite";

// The guest sample videos of Dynamic mode are simply the video files in public/samples/.
// Nothing in the code names them: this plugin lists the folder and serves the list at
// /samples/manifest.json (read again on each request in dev, written once into dist at
// build time). See docs/sample-videos.md for how to replace the videos.

export const SAMPLES_MANIFEST = "samples/manifest.json";
const VIDEO = /\.(mp4|webm)$/i;
const MAX_CAPTION = 80;

export interface SampleEntry {
  src: string;
  name?: string;
  position?: string;
}

function caption(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim().slice(0, MAX_CAPTION);
  return text || undefined;
}

/** Optional caption from <base name>.json next to the video: {"name", "position"}. */
function readSidecar(folder: string, file: string) {
  const sidecar = join(folder, `${parse(file).name}.json`);
  if (!existsSync(sidecar)) return {};
  try {
    const data: unknown = JSON.parse(readFileSync(sidecar, "utf8"));
    if (!data || typeof data !== "object") return {};
    const { name, position } = data as Record<string, unknown>;
    return { name: caption(name), position: caption(position) };
  } catch {
    // A broken sidecar only loses its caption; the video stays in the list.
    return {};
  }
}

/** Every *.mp4 / *.webm in the folder, in file name order, with its optional caption. */
export function buildSamplesManifest(folder: string): {
  videos: SampleEntry[];
} {
  if (!existsSync(folder)) return { videos: [] };
  const files = readdirSync(folder)
    .filter((file) => VIDEO.test(file) && statSync(join(folder, file)).isFile())
    // Code-point order, the same on every machine and in Docker.
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return {
    videos: files.map((file) => {
      const { name, position } = readSidecar(folder, file);
      return {
        src: `/samples/${encodeURIComponent(file)}`,
        ...(name ? { name } : {}),
        ...(position ? { position } : {}),
      };
    }),
  };
}

export function samplesManifest(): Plugin {
  let folder = "";
  const body = () => JSON.stringify(buildSamplesManifest(folder));
  return {
    name: "wozu-samples-manifest",
    configResolved(config) {
      folder = join(config.publicDir, "samples");
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split("?")[0] !== `/${SAMPLES_MANIFEST}`)
          return next();
        response.setHeader("Content-Type", "application/json");
        response.setHeader("Cache-Control", "no-cache");
        response.end(body());
      });
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: SAMPLES_MANIFEST,
        source: body(),
      });
    },
  };
}
