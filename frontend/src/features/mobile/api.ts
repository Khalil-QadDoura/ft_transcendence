import { apiClient } from "../../api/client";

// The one call Dynamic mode needs that main has no client for: the candidates' video feed
// of the HR tab. It uses the shared apiClient (tokens, refresh, errors). Job detail and
// apply come from features/jobs (#47), My videos from features/media (#73).
export const mobileApi = {
  feed: (signal?: AbortSignal) =>
    apiClient<{ items: FeedItem[]; next_cursor?: number | null }>(
      "/media/feed",
      { signal, params: { limit: 20 } },
    ),
};

export interface FeedItem {
  id: number;
  user_id: number;
  signed_url: string;
  author_name?: string | null;
  author_position?: string | null;
}
