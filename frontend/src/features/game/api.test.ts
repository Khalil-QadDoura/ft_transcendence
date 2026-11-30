import { afterEach, expect, test, vi } from "vitest";
import { gameApi } from "./api";

afterEach(() => vi.unstubAllGlobals());

test("castVote sends an object JSON body with Content-Type application/json", async () => {
  const fetchMock = vi.fn().mockResolvedValue(
    Response.json({
      room_id: 10,
      target_participant_id: 2,
      guess: "bot",
    }),
  );
  vi.stubGlobal("fetch", fetchMock);

  const res = await gameApi.castVote(10, 2, "bot");
  expect(res).toEqual({
    room_id: 10,
    target_participant_id: 2,
    guess: "bot",
  });

  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("/api/game/rooms/10/votes");
  expect(init.method).toBe("POST");
  expect(new Headers(init.headers).get("Content-Type")).toBe(
    "application/json",
  );
  expect(typeof init.body).toBe("string");
  expect(JSON.parse(init.body as string)).toEqual({
    target_participant_id: 2,
    guess: "bot",
  });
});
