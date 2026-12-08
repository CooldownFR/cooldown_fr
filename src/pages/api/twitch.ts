import type { APIRoute } from 'astro';
import {
  getTwitchAppAccessToken,
  fetchTwitchClips,
  fetchTwitchVods,
  fetchTwitchSchedule,
  fetchTwitchBroadcasterInfo,
} from '../../utils/twitch';
import type { TwitchApiResponse } from '../../types/media';
import { readEnv } from '../../utils/env';

export const prerender = false;

/** In-memory cache lifetime for the aggregated Twitch payload. */
const TWITCH_CACHE_TTL_MS = 60 * 1000;
let twitchCache: { body: string; expiresAt: number } | null = null;

/** Builds the aggregated Twitch payload (cached for TWITCH_CACHE_TTL_MS). Used by GET and the homepage. */
export async function loadTwitchResponse(): Promise<Response> {
  const clientId = readEnv('TWITCH_CLIENT_ID');
  const clientSecret = readEnv('TWITCH_CLIENT_SECRET');
  const broadcasterId = readEnv('TWITCH_BROADCASTER_ID');

  // Return a 500 error if credentials are missing — no mock fallback
  if (!clientId || !clientSecret || !broadcasterId) {
    return new Response(
      JSON.stringify({ success: false, error: 'Twitch API credentials not configured.' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  if (twitchCache && twitchCache.expiresAt > Date.now()) {
    return new Response(twitchCache.body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=180',
      },
    });
  }

  try {
    const accessToken = await getTwitchAppAccessToken(clientId, clientSecret);

    // 2. Concurrently fetch Clips, VODs, Schedule, and Broadcaster Info
    const [clipsResult, vodsResult, schedule, info] = await Promise.all([
      fetchTwitchClips(clientId, accessToken, broadcasterId),
      fetchTwitchVods(clientId, accessToken, broadcasterId),
      fetchTwitchSchedule(clientId, accessToken, broadcasterId),
      fetchTwitchBroadcasterInfo(clientId, accessToken, broadcasterId),
    ]);

    const responsePayload: TwitchApiResponse = {
      success: true,
      broadcaster: info.broadcaster,
      isLive: info.liveStream !== null,
      liveStream: info.liveStream,
      clips: clipsResult.clips,
      vods: vodsResult.vods,
      hasMoreClips: clipsResult.hasMore,
      hasMoreVods: vodsResult.hasMore,
      schedule,
    };

    // Return sanitized JSON response with edge caching
    const body = JSON.stringify(responsePayload);
    twitchCache = { body, expiresAt: Date.now() + TWITCH_CACHE_TTL_MS };
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=180',
      },
    });
  } catch (error: unknown) {
    console.error('Error handling /api/twitch request:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Failed to fetch Twitch media',
        clips: [],
        vods: [],
        schedule: { segments: [], vacation: null },
        isLive: false,
        liveStream: null,
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}

export const GET: APIRoute = () => loadTwitchResponse();
