/**
 * Media Type Definitions for Creator Video Hub
 */

export interface TwitchClip {
  id: string;
  url: string;
  embedUrl: string;
  broadcasterId: string;
  broadcasterName: string;
  creatorName: string;
  videoId: string;
  gameId: string;
  title: string;
  viewCount: number;
  createdAt: string;
  thumbnailUrl: string;
  duration: number; // in seconds
}

export interface TwitchVod {
  id: string;
  streamId: string;
  userId: string;
  userLogin: string;
  userName: string;
  title: string;
  description: string;
  createdAt: string;
  publishedAt: string;
  url: string;
  thumbnailUrl: string;
  viewable: string;
  viewCount: number;
  language: string;
  type: string; // "archive", "highlight", "upload"
  duration: string; // e.g. "3h24m10s"
}

export interface TwitchScheduleSegment {
  id: string;
  startTime: string;
  endTime: string;
  title: string;
  canceledUntil?: string | null;
  categoryName?: string;
  categoryId?: string;
  isRecurring: boolean;
}

export interface TwitchScheduleData {
  segments: TwitchScheduleSegment[];
  vacation?: {
    startTime: string;
    endTime: string;
  } | null;
  broadcasterId?: string;
  broadcasterName?: string;
}

export interface TwitchBroadcaster {
  id: string;
  login: string;
  displayName: string;
  profileImageUrl: string;
  description: string;
  offlineImageUrl?: string;
}

export interface TwitchLiveStream {
  id: string;
  userId: string;
  userName: string;
  gameName: string;
  title: string;
  viewerCount: number;
  startedAt: string;
  thumbnailUrl: string;
}

export interface TwitchApiResponse {
  success: boolean;
  broadcaster?: TwitchBroadcaster;
  isLive: boolean;
  liveStream: TwitchLiveStream | null;
  clips: TwitchClip[];
  vods: TwitchVod[];
  hasMoreClips?: boolean;
  hasMoreVods?: boolean;
  schedule: TwitchScheduleData;
  error?: string;
}

export interface YouTubeVideo {
  id: string;
  videoId: string;
  title: string;
  description: string;
  publishedAt: string;
  thumbnail: string;
  url: string;
  duration?: number; // in seconds
}
  id: string;
  title: string;
  customUrl?: string;
  avatarUrl?: string;
  subscriberCount?: string;
  videoCount?: string;
}

export interface YouTubeApiResponse {
  success: boolean;
  channel?: YouTubeChannelInfo;
  videos: YouTubeVideo[];
  hasMore?: boolean;
  isMock?: boolean;
  error?: string;
}

export type MediaPlatform = 'youtube' | 'twitch-clip' | 'twitch-vod';

export interface UnifiedMediaItem {
  id: string;
  platform: MediaPlatform;
  title: string;
  description?: string;
  thumbnail: string;
  publishedAt: string;
  url: string;
  embedId: string; // YouTube videoId, Twitch clip id, or Twitch VOD id
  viewCount?: number;
  duration?: string | number;
  creatorName?: string;
}

