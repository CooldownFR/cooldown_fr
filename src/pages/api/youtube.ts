import type { APIRoute } from 'astro';
import { fetchYouTubeUploads } from '../../utils/youtube';
import type { YouTubeApiResponse } from '../../types/media';
import { readEnv } from '../../utils/env';

export const prerender = false;

/** Builds the YouTube uploads payload. Used by GET and the homepage. */
export async function loadYouTubeResponse(): Promise<Response> {
  const apiKey = readEnv('YOUTUBE_API_KEY');
  const channelId = readEnv('YOUTUBE_CHANNEL_ID');

  // Return a 500 error if credentials are missing — no mock fallback
  if (!apiKey || !channelId) {
    return new Response(
      JSON.stringify({ success: false, error: 'YouTube API credentials not configured.' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const { videos, channel, hasMore } = await fetchYouTubeUploads(apiKey, channelId);

    const responsePayload: YouTubeApiResponse = {
      success: true,
      channel,
      videos,
      hasMore,
    };

    return new Response(JSON.stringify(responsePayload), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
      },
    });
  } catch (error: unknown) {
    console.error('Error handling /api/youtube request:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Failed to fetch YouTube uploads',
        videos: [],
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}

export const GET: APIRoute = () => loadYouTubeResponse();
