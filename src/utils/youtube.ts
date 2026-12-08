/**
 * YouTube Data API v3 Utility
 * Securely queries YouTube playlistItems for the uploads playlist on the server.
 */

import type {
  YouTubeVideo,
  YouTubeChannelInfo,
} from '../types/media';

/**
 * Converts a YouTube Channel ID to its default Uploads Playlist ID.
 * Standard YouTube Channel IDs start with "UC", and the uploads playlist is "UU" + the rest.
 */
export function getUploadsPlaylistId(channelId: string): string {
  const trimmed = channelId.trim();
  return trimmed.startsWith('UC') ? 'UU' + trimmed.slice(2) : trimmed;
}

/**
 * Calls the YouTube Data API. The key is sent in a header so it never appears in URLs or logs.
 */
function youtubeGet(url: string, apiKey: string): Promise<Response> {
  return fetch(url, { headers: { 'X-goog-api-key': apiKey } });
}

/**
 * Parses an ISO 8601 duration (e.g. "PT1H2M3S") into seconds.
 */
function parseIsoDurationToSeconds(iso: string | undefined): number | undefined {
  if (!iso) return undefined;
  const match = iso.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return undefined;
  const [, d = '0', h = '0', m = '0', s = '0'] = match;
  return parseInt(d, 10) * 86400 + parseInt(h, 10) * 3600 + parseInt(m, 10) * 60 + parseInt(s, 10);
}

/** Selects the highest available resolution thumbnail from YouTube snippet. */
function getBestThumbnail(thumbnails: YouTubeRawThumbnails | undefined): string {
  if (!thumbnails) return '';
  return (
    thumbnails.maxres?.url ||
    thumbnails.standard?.url ||
    thumbnails.high?.url ||
    thumbnails.medium?.url ||
    thumbnails.default?.url ||
    ''
  );
}

/** Number of uploads returned to the page. */
export const YOUTUBE_MAX_VIDEOS = 50;

/** The YouTube Data API returns at most 50 items per request. */
const YOUTUBE_API_MAX_RESULTS = 50;

/** In-memory cache lifetime, so page views don't spend API quota. */
const YOUTUBE_CACHE_TTL_MS = 5 * 60 * 1000;

type YouTubeUploads = { videos: YouTubeVideo[]; channel?: YouTubeChannelInfo; hasMore: boolean };

interface YouTubeRawThumbnail {
  url?: string;
}

interface YouTubeRawThumbnails {
  maxres?: YouTubeRawThumbnail;
  standard?: YouTubeRawThumbnail;
  high?: YouTubeRawThumbnail;
  medium?: YouTubeRawThumbnail;
  default?: YouTubeRawThumbnail;
}

interface YouTubeRawPlaylistItem {
  id?: string;
  contentDetails?: { videoId?: string };
  snippet?: {
    title?: string;
    description?: string;
    publishedAt?: string;
    thumbnails?: YouTubeRawThumbnails;
    resourceId?: { videoId?: string };
  };
}

interface YouTubeRawVideo {
  id: string;
  contentDetails?: { duration?: string };
}

interface YouTubeListResponse<T> {
  items?: T[];
  nextPageToken?: string;
}

let uploadsCache: { value: YouTubeUploads; expiresAt: number } | null = null;
let uploadsRequest: Promise<YouTubeUploads> | null = null;

/**
 * Fetches the most recent uploads (up to YOUTUBE_MAX_VIDEOS) from the channel's uploads playlist.
 * Successful results are cached; concurrent callers share one in-flight request.
 */
export function fetchYouTubeUploads(apiKey: string, channelId: string): Promise<YouTubeUploads> {
  if (uploadsCache && uploadsCache.expiresAt > Date.now()) {
    return Promise.resolve(uploadsCache.value);
  }
  if (!uploadsRequest) {
    uploadsRequest = loadYouTubeUploads(apiKey, channelId)
      .then((value) => {
        uploadsCache = { value, expiresAt: Date.now() + YOUTUBE_CACHE_TTL_MS };
        return value;
      })
      .finally(() => {
        uploadsRequest = null;
      });
  }
  return uploadsRequest;
}

async function loadYouTubeUploads(apiKey: string, channelId: string): Promise<YouTubeUploads> {
  const uploadsPlaylistId = getUploadsPlaylistId(channelId);
  const rawItems: YouTubeRawPlaylistItem[] = [];
  let pageToken: string | undefined;

  // playlistItems returns at most 50 items per page, so follow nextPageToken until we have enough.
  do {
    const pageParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
    const playlistUrl = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(
      uploadsPlaylistId
    )}&maxResults=${YOUTUBE_API_MAX_RESULTS}${pageParam}`;

    const playlistResponse = await youtubeGet(playlistUrl, apiKey);
    if (!playlistResponse.ok) {
      // Log the upstream body server-side only; it is never returned to clients.
      const errorBody = await playlistResponse.text();
      console.error(`YouTube playlistItems failed (${playlistResponse.status}):`, errorBody);
      if (rawItems.length === 0) {
        throw new Error(`YouTube API error (${playlistResponse.status})`);
      }
      console.warn(`YouTube playlist page failed (${playlistResponse.status}), using ${rawItems.length} videos.`);
      break;
    }

    const playlistData = (await playlistResponse.json()) as YouTubeListResponse<YouTubeRawPlaylistItem>;
    rawItems.push(...(playlistData.items || []));
    pageToken = playlistData.nextPageToken;
  } while (pageToken && rawItems.length < YOUTUBE_MAX_VIDEOS);

  const hasMore = Boolean(pageToken) || rawItems.length > YOUTUBE_MAX_VIDEOS;
  rawItems.splice(YOUTUBE_MAX_VIDEOS);

  const videoIds: string[] = rawItems
    .map((item) => item.contentDetails?.videoId || item.snippet?.resourceId?.videoId)
    .filter((id: string | undefined): id is string => !!id);

  // playlistItems does not expose durations, so query the videos endpoint in batches of 50, in parallel.
  const durationById = new Map<string, number | undefined>();
  const batches: string[][] = [];
  for (let i = 0; i < videoIds.length; i += YOUTUBE_API_MAX_RESULTS) {
    batches.push(videoIds.slice(i, i + YOUTUBE_API_MAX_RESULTS));
  }
  await Promise.all(
    batches.map(async (batch) => {
      try {
        const detailsUrl = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${encodeURIComponent(
          batch.join(',')
        )}`;
        const detailsRes = await youtubeGet(detailsUrl, apiKey);
        if (!detailsRes.ok) return;
        const detailsData = (await detailsRes.json()) as YouTubeListResponse<YouTubeRawVideo>;
        for (const v of detailsData.items || []) {
          durationById.set(v.id, parseIsoDurationToSeconds(v.contentDetails?.duration));
        }
      } catch (err) {
        console.warn('Could not fetch YouTube video durations:', err);
      }
    })
  );

  const videos: YouTubeVideo[] = rawItems
    .map((item): YouTubeVideo | null => {
      const snippet = item.snippet;
      const videoId =
        item.contentDetails?.videoId || snippet?.resourceId?.videoId;

      // Filter out private or deleted videos
      if (!snippet || !videoId || snippet.title === 'Private video' || snippet.title === 'Deleted video') {
        return null;
      }

      return {
        id: item.id ?? videoId,
        videoId,
        title: snippet.title || 'Untitled Video',
        description: snippet.description || '',
        publishedAt: snippet.publishedAt || new Date().toISOString(),
        thumbnail: getBestThumbnail(snippet.thumbnails),
        url: `https://www.youtube.com/watch?v=${videoId}`,
        duration: durationById.get(videoId),
      };
    })
    .filter((v: YouTubeVideo | null): v is YouTubeVideo => v !== null);

  // Channel details: only the channel id is used (to link to the YouTube channel)
  let channelInfo: YouTubeChannelInfo | undefined = undefined;
  try {
    const channelUrl = `https://www.googleapis.com/youtube/v3/channels?part=id&id=${encodeURIComponent(channelId)}`;
    const chanRes = await youtubeGet(channelUrl, apiKey);
    if (chanRes.ok) {
      const chanData = (await chanRes.json()) as YouTubeListResponse<{ id: string }>;
      if (chanData.items && chanData.items.length > 0) {
        channelInfo = { id: chanData.items[0].id };
      }
    }
  } catch (err) {
    console.warn('Could not fetch YouTube channel metadata:', err);
  }

  return { videos, channel: channelInfo, hasMore };
}


