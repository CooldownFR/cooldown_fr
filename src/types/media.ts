/**
 * Media Type Definitions for Creator Video Hub
 */

export interface TwitchClip {
  id: string;
  url: string;
  creatorName: string;
  title: string;
  viewCount: number;
  createdAt: string;
  thumbnailUrl: string;
  duration: number; // in seconds
}

export interface TwitchVod {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  publishedAt: string;
  url: string;
  thumbnailUrl: string;
  viewCount: number;
  duration: string; // e.g. "3h24m10s"
}

export interface TwitchScheduleSegment {
  id: string;
  startTime: string;
  endTime: string;
  title: string;
  categoryName?: string;
  isRecurring: boolean;
}

export interface TwitchScheduleData {
  segments: TwitchScheduleSegment[];
  vacation?: {
    startTime: string;
    endTime: string;
  } | null;
}

export interface TwitchBroadcaster {
  id: string;
  login: string;
  displayName: string;
  profileImageUrl: string;
  description: string;
}

export interface TwitchLiveStream {
  id: string;
  gameName: string;
  title: string;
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

export interface YouTubeChannelInfo {
  id: string;
}

export interface YouTubeApiResponse {
  success: boolean;
  channel?: YouTubeChannelInfo;
  videos: YouTubeVideo[];
  hasMore?: boolean;
  error?: string;
}

export type MediaPlatform = 'youtube' | 'twitch-clip' | 'twitch-vod' | 'instagram' | 'tiktok';

export interface UnifiedMediaItem {
  id: string;
  platform: MediaPlatform;
  title: string;
  description?: string;
  thumbnail: string;
  publishedAt: string;
  url: string;
  embedId: string; // YouTube videoId, Twitch clip/VOD id, Instagram media id, or TikTok video id
  viewCount?: number;
  duration?: string | number;
  creatorName?: string;
}

