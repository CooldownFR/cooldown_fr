/**
 * Instagram (Graph API) and TikTok (Video List API) utilities.
 * Credentials stay on the server; each platform is skipped when its env vars are missing.
 */

import type { UnifiedMediaItem } from '../types/media';
import { readEnv } from './env';

/** Maximum number of items pulled from each platform. */
export const SOCIAL_MAX_ITEMS = 50;

const INSTAGRAM_GRAPH_VERSION = 'v21.0';
/** TikTok's video list endpoint returns at most 20 videos per page. */
const TIKTOK_MAX_PAGE_SIZE = 20;
const TIKTOK_VIDEO_FIELDS = 'id,title,video_description,cover_image_url,share_url,create_time,duration,view_count';

/** In-memory cache lifetime, so page views don't spend API quota. */
const SOCIAL_CACHE_TTL_MS = 5 * 60 * 1000;

const socialCache = new Map<string, { value: UnifiedMediaItem[]; expiresAt: number }>();

function firstLine(text: string | undefined): string {
  return (text || '').split('\n').find((line) => line.trim())?.trim().slice(0, 120) || '';
}

/** Returns cached items while fresh; on failure serves the last good result (or nothing). */
async function cachedFetch(key: string, load: () => Promise<UnifiedMediaItem[]>): Promise<UnifiedMediaItem[]> {
  const hit = socialCache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value;
  try {
    const value = await load();
    socialCache.set(key, { value, expiresAt: Date.now() + SOCIAL_CACHE_TTL_MS });
    return value;
  } catch (err) {
    console.error(`Failed to load ${key} content:`, err);
    return hit?.value ?? [];
  }
}

async function loadInstagramVideos(userId: string, accessToken: string): Promise<UnifiedMediaItem[]> {
  const params = new URLSearchParams({
    fields: 'id,caption,media_type,thumbnail_url,media_url,permalink,timestamp',
    limit: String(SOCIAL_MAX_ITEMS),
    access_token: accessToken,
  });
  const res = await fetch(
    `https://graph.facebook.com/${INSTAGRAM_GRAPH_VERSION}/${encodeURIComponent(userId)}/media?${params}`
  );
  if (!res.ok) {
    throw new Error(`Instagram API error (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();

  return (data.data || [])
    .filter((m: any) => m.media_type === 'VIDEO')
    .slice(0, SOCIAL_MAX_ITEMS)
    .map((m: any): UnifiedMediaItem => {
      const caption = (m.caption || '').trim();
      return {
        id: `ig-${m.id}`,
        platform: 'instagram',
        title: firstLine(caption) || 'Vidéo Instagram',
        description: caption,
        thumbnail: m.thumbnail_url || m.media_url || '',
        publishedAt: m.timestamp,
        url: m.permalink,
        embedId: m.id,
      };
    });
}

async function loadTiktokVideos(accessToken: string): Promise<UnifiedMediaItem[]> {
  const videos: any[] = [];
  let cursor: number | undefined;
  let hasMore = true;

  // Pages of up to 20 videos; follow the cursor until we have SOCIAL_MAX_ITEMS or no more pages.
  while (hasMore && videos.length < SOCIAL_MAX_ITEMS) {
    const res = await fetch(`https://open.tiktokapis.com/v2/video/list/?fields=${TIKTOK_VIDEO_FIELDS}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        max_count: Math.min(TIKTOK_MAX_PAGE_SIZE, SOCIAL_MAX_ITEMS - videos.length),
        ...(cursor !== undefined ? { cursor } : {}),
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || (json.error?.code && json.error.code !== 'ok')) {
      const detail = json.error?.message || (await res.text().catch(() => ''));
      if (videos.length === 0) {
        throw new Error(`TikTok API error (${res.status}): ${detail}`);
      }
      console.warn(`TikTok video page failed (${res.status}), using ${videos.length} videos.`);
      break;
    }

    videos.push(...(json.data?.videos || []));
    hasMore = Boolean(json.data?.has_more) && json.data?.cursor !== undefined;
    cursor = json.data?.cursor;
  }

  return videos.slice(0, SOCIAL_MAX_ITEMS).map((v: any): UnifiedMediaItem => ({
    id: `tt-${v.id}`,
    platform: 'tiktok',
    title: v.title || firstLine(v.video_description) || 'Vidéo TikTok',
    description: v.video_description || '',
    thumbnail: v.cover_image_url || '',
    publishedAt: v.create_time ? new Date(v.create_time * 1000).toISOString() : '',
    url: v.share_url,
    embedId: v.id,
    viewCount: v.view_count,
    duration: v.duration,
  }));
}

/** Latest Instagram videos (Reels/video posts). Empty when INSTAGRAM_USER_ID or INSTAGRAM_ACCESS_TOKEN is unset. */
export function getInstagramVideos(): Promise<UnifiedMediaItem[]> {
  const userId = readEnv('INSTAGRAM_USER_ID');
  const accessToken = readEnv('INSTAGRAM_ACCESS_TOKEN');
  if (!userId || !accessToken) return Promise.resolve([]);
  return cachedFetch('instagram', () => loadInstagramVideos(userId, accessToken));
}

/** Latest TikTok videos. Empty when TIKTOK_ACCESS_TOKEN is unset. */
export function getTiktokVideos(): Promise<UnifiedMediaItem[]> {
  const accessToken = readEnv('TIKTOK_ACCESS_TOKEN');
  if (!accessToken) return Promise.resolve([]);
  return cachedFetch('tiktok', () => loadTiktokVideos(accessToken));
}
