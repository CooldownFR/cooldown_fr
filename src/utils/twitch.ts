/**
 * Twitch API Utility
 * Securely handles Twitch App Access Token generation and Helix API queries on the server.
 */

import type {
  TwitchApiResponse,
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
 * Fetches the 10 latest clips for a broadcaster.
 */
export async function fetchTwitchClips(
  clientId: string,
  accessToken: string,
  broadcasterId: string
): Promise<{ clips: TwitchClip[]; hasMore: boolean }> {
  const url = `https://api.twitch.tv/helix/clips?broadcaster_id=${encodeURIComponent(broadcasterId)}&first=100`;
  const response = await fetch(url, {
    headers: {
      'Client-Id': clientId,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    return { clips: [], hasMore: false };
  }

  const data = await response.json();
  const rawClips = data.data || [];

  return { clips: rawClips.map((clip: any) => ({
    id: clip.id,
    url: clip.url,
    embedUrl: clip.embed_url,
    broadcasterId: clip.broadcaster_id,
    broadcasterName: clip.broadcaster_name,
    creatorName: clip.creator_name,
    videoId: clip.video_id,
    gameId: clip.game_id,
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
      const url = `https://api.twitch.tv/helix/videos?user_id=${encodeURIComponent(broadcasterId)}&first=100&type=${type}`;
      const response = await fetch(url, {
        headers: {
          'Client-Id': clientId,
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (!response.ok) return { items: [] as any[], hasMore: false };
      const data = await response.json();
      return { items: (data.data || []) as any[], hasMore: Boolean(data.pagination?.cursor) };
    })
  );

  const hasMore = results.some((r) => r.hasMore);
  const seen = new Set<string>();
  const rawVideos = results.flatMap((r) => r.items).filter((vod: any) => {
    if (seen.has(vod.id)) return false;
    seen.add(vod.id);
    return true;
  });

  rawVideos.sort(
    (a: any, b: any) =>
      new Date(b.published_at || b.created_at).getTime() -
      new Date(a.published_at || a.created_at).getTime()
  );

  return {
    vods: rawVideos.map((vod: any) => ({
    id: vod.id,
    streamId: vod.stream_id || '',
    userId: vod.user_id,
    userLogin: vod.user_login,
    userName: vod.user_name,
    title: vod.title,
    description: vod.description || '',
    createdAt: vod.created_at,
    publishedAt: vod.published_at,
    url: vod.url,
    thumbnailUrl: sanitizeThumbnailUrl(vod.thumbnail_url),
    viewable: vod.viewable,
    viewCount: vod.view_count,
    language: vod.language,
    type: vod.type,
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
      broadcasterId,
    };
  }

  if (!response.ok) {
    console.warn(`Twitch Schedule request failed: ${response.status}`);
    return {
      segments: [],
      vacation: null,
      broadcasterId,
    };
  }

  const data = await response.json();
  const scheduleData = data.data || {};
  const rawSegments = scheduleData.segments || [];

  return {
    broadcasterId: scheduleData.broadcaster_id || broadcasterId,
    broadcasterName: scheduleData.broadcaster_name || '',
    vacation: scheduleData.vacation || null,
    segments: rawSegments.map((segment: any) => ({
      id: segment.id,
      startTime: segment.start_time,
      endTime: segment.end_time,
      title: segment.title,
      canceledUntil: segment.canceled_until || null,
      categoryName: segment.category?.name || 'General',
      categoryId: segment.category?.id || '',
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
      const userData = await userRes.json();
      if (userData.data && userData.data.length > 0) {
        const u = userData.data[0];
        broadcaster = {
          id: u.id,
          login: u.login,
          displayName: u.display_name,
          profileImageUrl: u.profile_image_url,
          description: u.description,
          offlineImageUrl: u.offline_image_url,
        };
      }
    }

    let liveStream: TwitchLiveStream | null = null;
    if (streamRes.ok) {
      const streamData = await streamRes.json();
      if (streamData.data && streamData.data.length > 0) {
        const s = streamData.data[0];
        liveStream = {
          id: s.id,
          userId: s.user_id,
          userName: s.user_name,
          gameName: s.game_name,
          title: s.title,
          viewerCount: s.viewer_count,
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

/**
 * Mock data for demo/preview when API credentials are not yet configured.
 */
export function getMockTwitchData(): TwitchApiResponse {
  const now = new Date();
  const inTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const sundayEvening = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const nextTuesday = new Date(now.getTime() + 48 * 60 * 60 * 1000);

  return {
    success: true,
    isLive: true,
    liveStream: {
      id: 'mock-live-stream-01',
      userId: '42880753',
      userName: 'cooldown_tv',
      gameName: 'Indie Games & Demos',
      title: '🔴 EARLY GAMER #142 | Découverte d\'accès anticipés & pépites indés !',
      viewerCount: 420,
      startedAt: inTwoHours.toISOString(),
      thumbnailUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=60',
    },
    broadcaster: {
      id: '42880753',
      login: 'cooldown_tv',
      displayName: 'Cooldown TV',
      profileImageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80',
      description: 'Média associatif jeu vidéo & pop-culture. Émissions Early Gamer le dimanche, sessions multijoueur communautaires et découvertes indés.',
    },
    clips: [
      {
        id: 'OutstandingAceClutch-MockClip1',
        url: 'https://clips.twitch.tv/OutstandingAceClutch-MockClip1',
        embedUrl: 'https://clips.twitch.tv/embed?clip=OutstandingAceClutch-MockClip1',
        broadcasterId: '42880753',
        broadcasterName: 'Cooldown TV',
        creatorName: 'Kaelen',
        videoId: '987654321',
        gameId: '516575',
        title: 'Le bug le plus improbable en plein live Early Gamer 😂',
        viewCount: 4320,
        createdAt: new Date(now.getTime() - 2 * 3600 * 1000).toISOString(),
        thumbnailUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=640&auto=format&fit=crop&q=60',
        duration: 32,
      },
      {
        id: 'HilariousTimingFail-MockClip2',
        url: 'https://clips.twitch.tv/HilariousTimingFail-MockClip2',
        embedUrl: 'https://clips.twitch.tv/embed?clip=HilariousTimingFail-MockClip2',
        broadcasterId: '42880753',
        broadcasterName: 'Cooldown TV',
        creatorName: 'Nox',
        videoId: '987654322',
        gameId: '516575',
        title: 'Session Magicka : le tir allié légendaire ! 🔥',
        viewCount: 2890,
        createdAt: new Date(now.getTime() - 14 * 3600 * 1000).toISOString(),
        thumbnailUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=640&auto=format&fit=crop&q=60',
        duration: 28,
      },
      {
        id: 'BestJumpscareReaction-MockClip3',
        url: 'https://clips.twitch.tv/BestJumpscareReaction-MockClip3',
        embedUrl: 'https://clips.twitch.tv/embed?clip=BestJumpscareReaction-MockClip3',
        broadcasterId: '42880753',
        broadcasterName: 'Cooldown TV',
        creatorName: 'SarahGamer',
        videoId: '987654323',
        gameId: '512953',
        title: 'Test du nouveau jeu d\'horreur indé : panique totale !',
        viewCount: 5100,
        createdAt: new Date(now.getTime() - 36 * 3600 * 1000).toISOString(),
        thumbnailUrl: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=640&auto=format&fit=crop&q=60',
        duration: 45,
      },
      {
        id: 'PrecisionSnipeHeadshot-MockClip4',
        url: 'https://clips.twitch.tv/PrecisionSnipeHeadshot-MockClip4',
        embedUrl: 'https://clips.twitch.tv/embed?clip=PrecisionSnipeHeadshot-MockClip4',
        broadcasterId: '42880753',
        broadcasterName: 'Cooldown TV',
        creatorName: 'Alexandre',
        videoId: '987654324',
        gameId: '516575',
        title: 'Victoire au bout du suspense sur Teamfight Tactics',
        viewCount: 1840,
        createdAt: new Date(now.getTime() - 48 * 3600 * 1000).toISOString(),
        thumbnailUrl: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=640&auto=format&fit=crop&q=60',
        duration: 24,
      },
    ],
    vods: [
      {
        id: '20240101',
        streamId: 'stream-01',
        userId: '42880753',
        userLogin: 'cooldown_tv',
        userName: 'Cooldown TV',
        title: 'Early Gamer #141 : 3 jeux prometteurs en accès anticipé',
        description: 'Replay intégral de l\'émission dominicale dédiée aux découvertes et playtests en direct.',
        createdAt: new Date(now.getTime() - 24 * 3600 * 1000).toISOString(),
        publishedAt: new Date(now.getTime() - 24 * 3600 * 1000).toISOString(),
        url: 'https://www.twitch.tv/videos/20240101',
        thumbnailUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=640&auto=format&fit=crop&q=60',
        viewable: 'public',
        viewCount: 3420,
        language: 'fr',
        type: 'archive',
        duration: '2h45m30s',
      },
      {
        id: '20240102',
        streamId: 'stream-02',
        userId: '42880753',
        userLogin: 'cooldown_tv',
        userName: 'Cooldown TV',
        title: 'Soirée Communautaire Cooldown : Customs & Mini-jeux',
        description: 'Session multijoueur avec les membres Discord et viewers de la chaîne.',
        createdAt: new Date(now.getTime() - 72 * 3600 * 1000).toISOString(),
        publishedAt: new Date(now.getTime() - 72 * 3600 * 1000).toISOString(),
        url: 'https://www.twitch.tv/videos/20240102',
        thumbnailUrl: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=640&auto=format&fit=crop&q=60',
        viewable: 'public',
        viewCount: 2200,
        language: 'fr',
        type: 'archive',
        duration: '3h15m10s',
      },
      {
        id: '20240103',
        streamId: 'stream-03',
        userId: '42880753',
        userLogin: 'cooldown_tv',
        userName: 'Cooldown TV',
        title: 'Tournoi Communautaire TFT : Phase Finale & Cast',
        description: 'Cast des playoffs du tournoi avec les joueurs de l\'association Cooldown.',
        createdAt: new Date(now.getTime() - 120 * 3600 * 1000).toISOString(),
        publishedAt: new Date(now.getTime() - 120 * 3600 * 1000).toISOString(),
        url: 'https://www.twitch.tv/videos/20240103',
        thumbnailUrl: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=640&auto=format&fit=crop&q=60',
        viewable: 'public',
        viewCount: 1980,
        language: 'fr',
        type: 'archive',
        duration: '2h50m40s',
      },
    ],
    schedule: {
      broadcasterId: '42880753',
      broadcasterName: 'Cooldown TV',
      vacation: null,
      segments: [
        {
          id: 'seg-1',
          startTime: sundayEvening.toISOString(),
          endTime: new Date(sundayEvening.getTime() + 3 * 3600 * 1000).toISOString(),
          title: '🎮 Émission Early Gamer : Découverte Jeux Indés',
          categoryName: 'Games + Demos',
          categoryId: '509658',
          isRecurring: true,
        },
        {
          id: 'seg-2',
          startTime: nextTuesday.toISOString(),
          endTime: new Date(nextTuesday.getTime() + 3 * 3600 * 1000).toISOString(),
          title: '⚔️ Soirée Multijoueur Communautaire & Co-op',
          categoryName: 'Party Games',
          categoryId: '516575',
          isRecurring: true,
        },
      ],
    },
  };
}

