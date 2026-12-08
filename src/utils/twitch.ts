/**
 * Twitch API Utility
 * Securely handles Twitch App Access Token generation and Helix API queries on the server.
 */

import type {
  TwitchClip,
  TwitchVod,
  TwitchScheduleData,
  TwitchBroadcaster,
  TwitchLiveStream
} from '../types/media';

interface TwitchTokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
}

/** Helix list responses wrap rows in `data` and paginate with `pagination.cursor`. */
interface TwitchPage<T> {
  data?: T[];
  pagination?: { cursor?: string };
}

interface TwitchRawClip {
  id: string;
  url: string;
  creator_name: string;
  title: string;
  view_count: number;
  created_at: string;
  thumbnail_url: string;
  duration: number;
}

interface TwitchRawVod {
  id: string;
  title: string;
  description?: string;
  created_at: string;
  published_at: string;
  url: string;
  thumbnail_url: string;
  view_count: number;
  duration: string;
}

interface TwitchRawSegment {
  id: string;
  start_time: string;
  end_time: string;
  title: string;
  category?: { name?: string } | null;
  is_recurring?: boolean;
}

interface TwitchRawSchedule {
  segments?: TwitchRawSegment[];
  vacation?: { start_time: string; end_time: string } | null;
}

interface TwitchRawUser {
  id: string;
  login: string;
  display_name: string;
  profile_image_url: string;
  description: string;
}

interface TwitchRawStream {
  id: string;
  game_name: string;
  title: string;
  started_at: string;
  thumbnail_url: string;
}

/**
 * Generates an OAuth App Access Token using Twitch Client Credentials flow.
 */
export async function getTwitchAppAccessToken(
  clientId: string,
  clientSecret: string
): Promise<string> {
  const tokenUrl = 'https://id.twitch.tv/oauth2/token';
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'client_credentials',
  });

  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to obtain Twitch OAuth token: ${response.status} ${errorText}`);
  }

  const data = (await response.json()) as TwitchTokenResponse;
  return data.access_token;
}

/**
 * Replaces Twitch thumbnail templates (%{width}x%{height}) with real pixel dimensions.
 */
function sanitizeThumbnailUrl(templateUrl: string, width = 640, height = 360): string {
  if (!templateUrl) return '';
  return templateUrl
    .replace('%{width}', width.toString())
    .replace('%{height}', height.toString())
    .replace('-{width}x{height}', `-${width}x${height}`);
}

/**
 * Fetches up to 50 of the latest clips for a broadcaster.
 */
export async function fetchTwitchClips(
  clientId: string,
  accessToken: string,
  broadcasterId: string
): Promise<{ clips: TwitchClip[]; hasMore: boolean }> {
  const url = `https://api.twitch.tv/helix/clips?broadcaster_id=${encodeURIComponent(broadcasterId)}&first=50`;
  const response = await fetch(url, {
    headers: {
      'Client-Id': clientId,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    return { clips: [], hasMore: false };
  }

  const data = (await response.json()) as TwitchPage<TwitchRawClip>;
  const rawClips = data.data || [];

  return { clips: rawClips.map((clip) => ({
    id: clip.id,
    url: clip.url,
    creatorName: clip.creator_name,
    title: clip.title,
    viewCount: clip.view_count,
    createdAt: clip.created_at,
    thumbnailUrl: clip.thumbnail_url,
    duration: Math.round(clip.duration),
  })), hasMore: Boolean(data.pagination?.cursor) };
}

/**
 * Fetches past broadcasts (archives), highlights and uploads for a broadcaster.
 * Helix accepts a single `type` per request, so each type is queried and merged.
 */
export async function fetchTwitchVods(
  clientId: string,
  accessToken: string,
  broadcasterId: string
): Promise<{ vods: TwitchVod[]; hasMore: boolean }> {
  const types = ['archive', 'highlight', 'upload'] as const;

  const results = await Promise.all(
    types.map(async (type) => {
      const url = `https://api.twitch.tv/helix/videos?user_id=${encodeURIComponent(broadcasterId)}&first=50&type=${type}`;
      const response = await fetch(url, {
        headers: {
          'Client-Id': clientId,
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (!response.ok) return { items: [] as TwitchRawVod[], hasMore: false };
      const data = (await response.json()) as TwitchPage<TwitchRawVod>;
      return { items: data.data || [], hasMore: Boolean(data.pagination?.cursor) };
    })
  );

  const hasMore = results.some((r) => r.hasMore);
  const seen = new Set<string>();
  const rawVideos = results.flatMap((r) => r.items).filter((vod) => {
    if (seen.has(vod.id)) return false;
    seen.add(vod.id);
    return true;
  });

  rawVideos.sort(
    (a, b) =>
      new Date(b.published_at || b.created_at).getTime() -
      new Date(a.published_at || a.created_at).getTime()
  );

  return {
    vods: rawVideos.map((vod) => ({
    id: vod.id,
    title: vod.title,
    description: vod.description || '',
    createdAt: vod.created_at,
    publishedAt: vod.published_at,
    url: vod.url,
    thumbnailUrl: sanitizeThumbnailUrl(vod.thumbnail_url),
    viewCount: vod.view_count,
    duration: vod.duration,
    })),
    hasMore,
  };
}

/**
 * Fetches the stream schedule for a broadcaster.
 * Handles HTTP 404 gracefully when a creator does not have a schedule configured.
 */
export async function fetchTwitchSchedule(
  clientId: string,
  accessToken: string,
  broadcasterId: string
): Promise<TwitchScheduleData> {
  const url = `https://api.twitch.tv/helix/schedule?broadcaster_id=${encodeURIComponent(broadcasterId)}`;
  const response = await fetch(url, {
    headers: {
      'Client-Id': clientId,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  // Twitch returns 404 if the broadcaster hasn't set up a schedule in Creator Dashboard
  if (response.status === 404) {
    return {
      segments: [],
      vacation: null,
    };
  }

  if (!response.ok) {
    console.warn(`Twitch Schedule request failed: ${response.status}`);
    return {
      segments: [],
      vacation: null,
    };
  }

  const data = (await response.json()) as { data?: TwitchRawSchedule };
  const scheduleData: TwitchRawSchedule = data.data || {};
  const rawSegments = scheduleData.segments || [];

  return {
    vacation: scheduleData.vacation
      ? { startTime: scheduleData.vacation.start_time, endTime: scheduleData.vacation.end_time }
      : null,
    segments: rawSegments.map((segment) => ({
      id: segment.id,
      startTime: segment.start_time,
      endTime: segment.end_time,
      title: segment.title,
      categoryName: segment.category?.name || 'General',
      isRecurring: segment.is_recurring ?? false,
    })),
  };
}

/**
 * Fetches broadcaster profile and live status.
 */
export async function fetchTwitchBroadcasterInfo(
  clientId: string,
  accessToken: string,
  broadcasterId: string
): Promise<{ broadcaster?: TwitchBroadcaster; liveStream: TwitchLiveStream | null }> {
  try {
    const [userRes, streamRes] = await Promise.all([
      fetch(`https://api.twitch.tv/helix/users?id=${encodeURIComponent(broadcasterId)}`, {
        headers: { 'Client-Id': clientId, Authorization: `Bearer ${accessToken}` },
      }),
      fetch(`https://api.twitch.tv/helix/streams?user_id=${encodeURIComponent(broadcasterId)}`, {
        headers: { 'Client-Id': clientId, Authorization: `Bearer ${accessToken}` },
      }),
    ]);

    let broadcaster: TwitchBroadcaster | undefined = undefined;
    if (userRes.ok) {
      const userData = (await userRes.json()) as TwitchPage<TwitchRawUser>;
      if (userData.data && userData.data.length > 0) {
        const u = userData.data[0];
        broadcaster = {
          id: u.id,
          login: u.login,
          displayName: u.display_name,
          profileImageUrl: u.profile_image_url,
          description: u.description,
        };
      }
    }

    let liveStream: TwitchLiveStream | null = null;
    if (streamRes.ok) {
      const streamData = (await streamRes.json()) as TwitchPage<TwitchRawStream>;
      if (streamData.data && streamData.data.length > 0) {
        const s = streamData.data[0];
        liveStream = {
          id: s.id,
          gameName: s.game_name,
          title: s.title,
          startedAt: s.started_at,
          thumbnailUrl: sanitizeThumbnailUrl(s.thumbnail_url),
        };
      }
    }

    return { broadcaster, liveStream };
  } catch (err) {
    console.error('Error fetching broadcaster info:', err);
    return { broadcaster: undefined, liveStream: null };
  }
}


