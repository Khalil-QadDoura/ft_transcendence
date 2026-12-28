import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { buildSamplesManifest } from "./samples-manifest.ts";

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "wozu-samples-"));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

function touch(name: string, content = "x") {
  writeFileSync(join(folder, name), content);
}

describe("samples manifest", () => {
  test("an empty folder gives an empty list", () => {
    expect(buildSamplesManifest(folder)).toEqual({ videos: [] });
  });

  test("the folder as Git has it (only .gitkeep) gives an empty list", () => {
    touch(".gitkeep", "");
    expect(buildSamplesManifest(folder)).toEqual({ videos: [] });
  });

  test("a missing folder gives an empty list", () => {
    expect(buildSamplesManifest(join(folder, "nope"))).toEqual({ videos: [] });
  });

  test("every mp4/webm in file name order; other files are ignored", () => {
    for (const name of [
      "b.webm",
      "02-cook.MP4",
      "a.mp4",
      "notes.txt",
      "poster.jpg",
      "a.json",
      ".DS_Store",
    ])
      touch(name);
    mkdirSync(join(folder, "folder.mp4"));
    expect(buildSamplesManifest(folder).videos.map((v) => v.src)).toEqual([
      "/samples/02-cook.MP4",
      "/samples/a.mp4",
      "/samples/b.webm",
    ]);
  });

  test("the sidecar <base name>.json gives the caption; none gives no caption", () => {
    touch("a.mp4");
    touch("a.json", JSON.stringify({ name: " Aisha ", position: "Barista" }));
    touch("b.mp4");
    touch("c.mp4");
    touch("c.json", JSON.stringify({ name: "Omar" }));
    expect(buildSamplesManifest(folder).videos).toEqual([
      { src: "/samples/a.mp4", name: "Aisha", position: "Barista" },
      { src: "/samples/b.mp4" },
      { src: "/samples/c.mp4", name: "Omar" },
    ]);
  });

  test("a broken or odd sidecar only loses the caption", () => {
    touch("a.mp4");
    touch("a.json", "{ not json");
    touch("b.mp4");
    touch("b.json", JSON.stringify({ name: 42, position: "x".repeat(200) }));
    expect(buildSamplesManifest(folder).videos).toEqual([
      { src: "/samples/a.mp4" },
      { src: "/samples/b.mp4", position: "x".repeat(80) },
    ]);
  });

  test("file names are URL-encoded", () => {
    touch("my video.mp4");
    expect(buildSamplesManifest(folder).videos[0].src).toBe(
      "/samples/my%20video.mp4",
    );
  });
});
