# Guest sample videos (Dynamic mode)

A visitor who is not signed in never sees real users' videos. The Dynamic home (`/m`) and the
employer's guest HR tab play only the **sample videos** in `frontend/public/samples/`.

## The folder is empty in Git, on purpose

PO decision (byul-byul, 2026-12-02): **no video file is ever committed.** The repository is
public and a file stays in its history once merged, so a clip may only enter it if the team
made it or holds a licence to publish it, and today it holds none. The two advertising clips
of the first version of #113 are third-party material and were removed from the branch,
including its history.

So `frontend/public/samples/` holds only `.gitkeep` in Git. `.gitignore` ignores everything
else in it: video files, their caption sidecars and the generated manifest. A fresh clone,
CI and the Docker image built from it have no sample video, and the guest home shows its
empty state: the wordmark and the two start buttons, nothing else.

## Showing clips in a demo

The presenter does this on the demo machine, before the stack is built:

1. Take clips the team has the right to show: recorded by a team member, with the consent of
   everyone who appears in them, or under a licence that allows it. No ads, no clips found
   online, no logos or watermarks of others.
2. Copy them into `frontend/public/samples/` (see the format advice below). Name them for the
   order you want: `01-cook.mp4`, `02-barista.mp4`.
3. Run `make` (or rebuild the frontend image). The clips go into the **local** frontend image
   only: the Docker build context is `frontend/`, and `frontend/.dockerignore` does not
   exclude them, so `COPY . .` in `frontend/Dockerfile` takes them in.
4. Never `git add -f` them. `git status` does not show them; `git ls-files
frontend/public/samples` lists only `.gitkeep`.

To remove them, delete the files and rebuild. In `npm run dev` a reload of `/m` is enough.

## How the list is made

Nothing in the code names a video file. `plugins/samples-manifest.ts` (a small Vite plugin,
registered in `vite.config.ts`) lists the folder:

- every `*.mp4` and `*.webm` file directly in `public/samples/` is a sample;
- the order is the file-name order (code-point order: `01-…` before `02-…`, upper case
  before lower case);
- any other file (`.gitkeep`, images, notes, `.DS_Store`, sub-folders) is ignored;
- an empty or missing folder gives an empty list, and the home shows only the wordmark and
  the two start buttons.

The list is served at `/samples/manifest.json`:

- `npm run dev` builds it again on every request, so a video you add or remove shows up
  when you reload the page, without restarting the dev server;
- `npm run build` writes it once into `dist/samples/manifest.json`. The Docker image runs
  the same build after `COPY . .`, so it picks up whatever is in the folder at build time.

`public/samples/manifest.json` is git-ignored and never hand-edited. The browser checks every
entry (`src/features/mobile/samples.ts`): only files directly under `/samples/` are played.

## Optional caption (sidecar file)

Next to a video, a JSON file with the same base name adds a caption:

```text
public/samples/01-cook.mp4
public/samples/01-cook.json
```

```json
{ "name": "Aisha", "position": "Line cook" }
```

- Both fields are optional; each is trimmed and cut to 80 characters.
- No sidecar, or a broken one, means no caption. The video then gets the screen-reader
  label "Sample video N" in the user's language.
- The sidecar is shown as written; it is not translated.
- It is git-ignored like the clip: a name belongs to a person in a local clip.

## Size and format advice

Every guest downloads these files, often on a phone connection:

- H.264 video with AAC audio in MP4 (or VP9/Opus in WebM). HEVC/H.265 does not play in
  every browser.
- At most 720 px on the **short** side: 720×1280 for an upright phone clip, 1280×720 for a
  landscape one. 15–30 seconds, about 6 MB or less each (8 MB at most).
- "faststart" (the `moov` atom at the start), so playback starts before the whole file
  has arrived.

With ffmpeg installed (the short side becomes at most 720 px, the other keeps the ratio):

```sh
ffmpeg -i input.mov -vf "scale='if(gt(iw,ih),-2,min(720,iw))':'if(gt(iw,ih),min(720,ih),-2)'" \
  -c:v libx264 -crf 26 -preset slow -maxrate 2M -bufsize 4M \
  -c:a aac -b:a 96k -movflags +faststart 01-cook.mp4
```

Raise `-crf` (for example 28) if the file is still over 6 MB.
