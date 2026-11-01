/**
 * YouTube Data API v3 Utility
 * Securely queries YouTube playlistItems for the uploads playlist on the server.
 */

import type {
  YouTubeApiResponse,
  YouTubeVideo,
  YouTubeChannelInfo,
} from '../types/media';

/**
 * Converts a YouTube Channel ID to its default Uploads Playlist ID.
 * Standard YouTube Channel IDs start with "UC", and the uploads playlist is "UU" + the rest.
 */
export function getUploadsPlaylistId(channelId: string): string {
  const trimmed = channelId.trim();
  if (trimmed.startsWith('UC')) {
    return 'UU' + trimmed.slice(2);
  }
  if (trimmed.startsWith('UU')) {
    return trimmed;
  }
  return trimmed;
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

/**
 * Selects the highest available resolution thumbnail from YouTube snippet.
 */
function getBestThumbnail(thumbnails: any): string {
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
export const YOUTUBE_MAX_VIDEOS = 100;

/** The YouTube Data API returns at most 50 items per request. */
const YOUTUBE_API_MAX_RESULTS = 50;

/** In-memory cache lifetime, so page views don't spend API quota. */
const YOUTUBE_CACHE_TTL_MS = 5 * 60 * 1000;

type YouTubeUploads = { videos: YouTubeVideo[]; channel?: YouTubeChannelInfo; hasMore: boolean };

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
  const rawItems: any[] = [];
  let pageToken: string | undefined;

  // playlistItems returns at most 50 items per page, so follow nextPageToken until we have enough.
  do {
    const pageParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
    const playlistUrl = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(
      uploadsPlaylistId
    )}&maxResults=${YOUTUBE_API_MAX_RESULTS}${pageParam}&key=${encodeURIComponent(apiKey)}`;

    const playlistResponse = await fetch(playlistUrl);
    if (!playlistResponse.ok) {
      const errorBody = await playlistResponse.text();
      if (rawItems.length === 0) {
        throw new Error(`YouTube API error (${playlistResponse.status}): ${errorBody}`);
      }
      console.warn(`YouTube playlist page failed (${playlistResponse.status}), using ${rawItems.length} videos.`);
      break;
    }

    const playlistData = await playlistResponse.json();
    rawItems.push(...(playlistData.items || []));
    pageToken = playlistData.nextPageToken;
  } while (pageToken && rawItems.length < YOUTUBE_MAX_VIDEOS);

  const hasMore = Boolean(pageToken) || rawItems.length > YOUTUBE_MAX_VIDEOS;
  rawItems.splice(YOUTUBE_MAX_VIDEOS);

  const videoIds: string[] = rawItems
    .map((item: any) => item.contentDetails?.videoId || item.snippet?.resourceId?.videoId)
    .filter((id: string | undefined): id is string => !!id);

  // playlistItems does not expose durations, so query the videos endpoint in batches of 50, in parallel.
  const durationById = new Map<string, number>();
  const batches: string[][] = [];
  for (let i = 0; i < videoIds.length; i += YOUTUBE_API_MAX_RESULTS) {
    batches.push(videoIds.slice(i, i + YOUTUBE_API_MAX_RESULTS));
  }
  await Promise.all(
    batches.map(async (batch) => {
      try {
        const detailsUrl = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${encodeURIComponent(
          batch.join(',')
        )}&key=${encodeURIComponent(apiKey)}`;
        const detailsRes = await fetch(detailsUrl);
        if (!detailsRes.ok) return;
        const detailsData = await detailsRes.json();
        for (const v of detailsData.items || []) {
          durationById.set(v.id, parseIsoDurationToSeconds(v.contentDetails?.duration));
        }
      } catch (err) {
        console.warn('Could not fetch YouTube video durations:', err);
      }
    })
  );

  const videos: YouTubeVideo[] = rawItems
    .map((item: any) => {
      const snippet = item.snippet;
      const videoId =
        item.contentDetails?.videoId || snippet?.resourceId?.videoId;

      // Filter out private or deleted videos
      if (!videoId || snippet?.title === 'Private video' || snippet?.title === 'Deleted video') {
        return null;
      }

      return {
        id: item.id,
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

  // Optional: Fetch Channel details (title, avatar, stats)
  let channelInfo: YouTubeChannelInfo | undefined = undefined;
  try {
    const channelUrl = `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&id=${encodeURIComponent(
      channelId
    )}&key=${encodeURIComponent(apiKey)}`;
    const chanRes = await fetch(channelUrl);
    if (chanRes.ok) {
      const chanData = await chanRes.json();
      if (chanData.items && chanData.items.length > 0) {
        const item = chanData.items[0];
        channelInfo = {
          id: item.id,
          title: item.snippet?.title || '',
          customUrl: item.snippet?.customUrl || '',
          avatarUrl: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.default?.url || '',
          subscriberCount: item.statistics?.subscriberCount || '0',
          videoCount: item.statistics?.videoCount || '0',
        };
      }
    }
  } catch (err) {
    console.warn('Could not fetch YouTube channel metadata:', err);
  }

  return { videos, channel: channelInfo, hasMore };
}

/**
 * High-quality mock data for demo/preview when YouTube API credentials are not yet configured.
 */
export function getMockYouTubeData(): YouTubeApiResponse {
  const now = new Date();

  return {
    success: true,
    isMock: true,
    channel: {
      id: 'UC_cooldown_channel_id',
      title: 'Cooldown',
      customUrl: '@cooldownfr',
      avatarUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80',
      subscriberCount: '24500',
      videoCount: '192',
    },
    videos: [
      {
        id: 'yt-item-1',
        videoId: 'dQw4w9WgXcQ',
        title: 'EARLY GAMER : Les 5 meilleurs jeux indés & accès anticipés à ne pas manquer !',
        description: 'Sélection des meilleures sorties indépendantes du moment, gameplay et avis complet de l\'équipe Cooldown.',
        publishedAt: new Date(now.getTime() - 24 * 3600 * 1000).toISOString(),
        thumbnail: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80',
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      },
      {
        id: 'yt-item-2',
        videoId: 'L_LUpnjgPso',
        title: 'TEST COMPLET : Ce RPG indépendant est-il le chef-d\'œuvre inattendu de l\'année ?',
        description: 'Test en profondeur des mécaniques, de la narration, des graphismes et de la bande originale.',
        publishedAt: new Date(now.getTime() - 4 * 24 * 3600 * 1000).toISOString(),
        thumbnail: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=800&auto=format&fit=crop&q=80',
        url: 'https://www.youtube.com/watch?v=L_LUpnjgPso',
      },
      {
        id: 'yt-item-3',
        videoId: 'kJQP7kiw5Fk',
        title: 'BEST-OF COOLDOWN TV : Les fous rires et moments cultes en live !',
        description: 'Compilation des moments les plus drôles, fails mémorables et victoires improbables en direct.',
        publishedAt: new Date(now.getTime() - 8 * 24 * 3600 * 1000).toISOString(),
        thumbnail: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&auto=format&fit=crop&q=80',
        url: 'https://www.youtube.com/watch?v=kJQP7kiw5Fk',
      },
      {
        id: 'yt-item-4',
        videoId: 'fJ9rUzIMcZQ',
        title: 'DOSSIER : Pourquoi les jeux de survie coopératifs fascinent autant ?',
        description: 'Analyse sociologique et technique du phénomène des jeux coopératifs dans l\'univers gaming contemporain.',
        publishedAt: new Date(now.getTime() - 14 * 24 * 3600 * 1000).toISOString(),
        thumbnail: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=800&auto=format&fit=crop&q=80',
        url: 'https://www.youtube.com/watch?v=fJ9rUzIMcZQ',
      },
      {
        id: 'yt-item-5',
        videoId: 'ZbZSe6N_BXs',
        title: 'GUIDE & ASTUCES : Bien débuter et maîtriser les bases du jeu',
        description: 'Tutoriel complet pas à pas pour progresser rapidement sans perdre de temps.',
        publishedAt: new Date(now.getTime() - 21 * 24 * 3600 * 1000).toISOString(),
        thumbnail: 'https://images.unsplash.com/photo-1563089145-599997674d42?w=800&auto=format&fit=crop&q=80',
        url: 'https://www.youtube.com/watch?v=ZbZSe6N_BXs',
      },
    ],
  };
}

