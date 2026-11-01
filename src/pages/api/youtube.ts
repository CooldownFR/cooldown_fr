import type { APIRoute } from 'astro';
import { fetchYouTubeUploads } from '../../utils/youtube';
import type { YouTubeApiResponse } from '../../types/media';

export const prerender = false;

export const GET: APIRoute = async () => {
  const env = (import.meta as any).env || {};
  const apiKey = env.YOUTUBE_API_KEY || process.env.YOUTUBE_API_KEY;
  const channelId = env.YOUTUBE_CHANNEL_ID || process.env.YOUTUBE_CHANNEL_ID;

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
  } catch (error: any) {
    console.error('Error handling /api/youtube request:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || 'Failed to fetch YouTube uploads',
        videos: [],
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
};
