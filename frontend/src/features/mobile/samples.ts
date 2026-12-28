import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

// Guests only ever see these sample videos, never real users' videos. The list is
// generated from the files in public/samples/ (plugins/samples-manifest.ts), so new ad
// videos need no code change. Only files directly under /samples/ are accepted: the
// manifest cannot point the player at another site. The caption is optional.
const sample = z.object({
  src: z
    .string()
    .regex(/^\/samples\/[\w.~%!*'()-]+\.(mp4|webm)$/i)
    .refine((src) => !src.includes("..")),
  name: z.string().max(80).optional(),
  position: z.string().max(80).optional(),
});
const manifest = z.object({ videos: z.array(sample).max(50) });
export type SampleVideo = z.infer<typeof sample>;

export const SAMPLES_URL = "/samples/manifest.json";

export async function fetchSamples(signal?: AbortSignal) {
  const response = await fetch(SAMPLES_URL, { signal });
  if (!response.ok) return [];
  const parsed = manifest.safeParse(await response.json());
  return parsed.success ? parsed.data.videos : [];
}

export function useSamples() {
  return useQuery({
    queryKey: ["mobile", "samples"],
    // A missing or broken manifest means "no samples", never an error screen.
    queryFn: ({ signal }) => fetchSamples(signal).catch(() => []),
    staleTime: Infinity,
    retry: false,
  });
}
