import { describe, expect, test } from "vitest";
import en from "../legal/privacy-policy.md?raw";
import ar from "../legal/translations/ar/privacy-policy.md?raw";
import az from "../legal/translations/az/privacy-policy.md?raw";
import ru from "../legal/translations/ru/privacy-policy.md?raw";
import tr from "../legal/translations/tr/privacy-policy.md?raw";
import { ROLE_KEY, UI_KEY } from "./storage";
import { TILE_URL } from "./JobsMap";

// Dynamic mode stores two keys in the browser and its jobs map loads OpenStreetMap
// tiles; the privacy policy says so in every language the app ships.

const policies = { en, ar, az, ru, tr };
const lastUpdated = (text: string) => /^Last updated: (.+)$/m.exec(text)?.[1];
const section = (text: string, number: number) =>
  text.split(/^## /m).find((part) => part.startsWith(`${number}.`)) ?? "";

describe.each(Object.entries(policies))("privacy policy (%s)", (_, text) => {
  test("section 7 names the interface mode and role keys", () => {
    expect(section(text, 7)).toContain(`\`${UI_KEY}\``);
    expect(section(text, 7)).toContain(`\`${ROLE_KEY}\``);
  });

  test("section 5 has the OpenStreetMap tiles item with the OSMF policy link", () => {
    const thirdParties = section(text, 5);
    expect(thirdParties).toMatch(/^### .*OpenStreetMap/m);
    expect(thirdParties).toContain(
      "https://osmfoundation.org/wiki/Privacy_Policy",
    );
  });

  test("has the same date and the same structure as the English text", () => {
    expect(lastUpdated(text)).toBe(lastUpdated(en));
    const count = (s: string, pattern: RegExp) => s.match(pattern)?.length ?? 0;
    expect(count(text, /^### /gm)).toBe(count(en, /^### /gm));
    expect(count(text, /^- /gm)).toBe(count(en, /^- /gm));
  });
});

test("the tiles the policy describes are the ones the map loads", () => {
  expect(new URL(TILE_URL.replace(/[{}]/g, "")).hostname).toBe(
    "tile.openstreetmap.org",
  );
  expect(section(en, 5)).toContain("OpenStreetMap tile servers");
});
