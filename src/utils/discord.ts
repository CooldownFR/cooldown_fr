/**
 * Discord scheduled events for the community server.
 * The bot token stays on the server; the section is hidden when DISCORD_GUILD_ID or DISCORD_BOT_TOKEN is unset.
 */

import { readEnv } from './env';

const DISCORD_API_BASE = 'https://discord.com/api/v10';
/** Maximum number of event cards shown on the homepage. */
export const DISCORD_MAX_EVENTS = 4;


/** Discord scheduled event status: 1 = scheduled, 2 = active (live now). */
const STATUS_SCHEDULED = 1;
const STATUS_ACTIVE = 2;
/** Discord scheduled event entity type: 3 = external (location-based, i.e. IRL). */
const ENTITY_EXTERNAL = 3;

const PARIS_TZ = 'Europe/Paris';

export interface DiscordEventCard {
  id: string;
  day: string;
  month: string;
  tag: string;
  mode: 'online' | 'irl';
  title: string;
  description: string;
  href: string;
  linkLabel: string;
  imageUrl: string | null;
}

interface DiscordScheduledEvent {
  id: string;
  name: string;
  description?: string | null;
  image?: string | null;
  scheduled_start_time: string;
  status: number;
  entity_type: number;
  entity_metadata?: { location?: string } | null;
}

/** Known social hosts mapped to their display name. Matches the host itself and its subdomains. */
const SOCIAL_NAMES: Record<string, string> = {
  'youtube.com': 'YouTube',
  'youtu.be': 'YouTube',
  'twitch.tv': 'Twitch',
  'instagram.com': 'Instagram',
  'tiktok.com': 'TikTok',
  'discord.com': 'Discord',
  'discord.gg': 'Discord',
  'twitter.com': 'Twitter',
  'x.com': 'Twitter',
  'facebook.com': 'Facebook',
  'fb.me': 'Facebook',
  'steampowered.com': 'Steam',
  'steamcommunity.com': 'Steam',
};

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Display name of a configured social network matching the URL's host, or undefined. */
function getSocialName(url: string): string | undefined {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return undefined;
  }
  const domain = Object.keys(SOCIAL_NAMES).find((d) => host === d || host.endsWith(`.${d}`));
  return domain ? SOCIAL_NAMES[domain] : undefined;
}

/** Label for a link: the social name for configured socials, otherwise the title-cased domain without its extension. */
export function getLinkLabel(url: string): string {
  const social = getSocialName(url);
  if (social) return social;

  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return 'Lien';
  }
  const labels = host.split('.');
  const name = labels.length > 1 ? labels.slice(0, -1).join('.') : host;
  return name
    .split(/[-_.]+/)
    .filter(Boolean)
    .map(capitalize)
    .join(' ');
}

/** First http(s) URL found in the event's location or description, if any. */
function findEventUrl(event: DiscordScheduledEvent): string | undefined {
  const text = `${event.entity_metadata?.location || ''} ${event.description || ''}`;
  const match = text.match(/https?:\/\/[^\s<>"']+/);
  return match?.[0].replace(/[.,;:!?)]+$/, '');
}

function toCard(guildId: string, event: DiscordScheduledEvent): DiscordEventCard {
  const start = new Date(event.scheduled_start_time);
  const day = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', timeZone: PARIS_TZ }).format(start);
  const month = capitalize(new Intl.DateTimeFormat('fr-FR', { month: 'long', timeZone: PARIS_TZ }).format(start));
  const location = event.entity_metadata?.location?.trim();
  const isIrl = event.entity_type === ENTITY_EXTERNAL;
  // Location shown exactly as set on the Discord event; a configured social URL is shown by its name instead.
  const tag = location
    ? getSocialName(location) ?? location
    : isIrl
      ? 'Lieu à venir'
      : 'En ligne • Discord';
  const description = (event.description || '').trim();
  const href = findEventUrl(event) ?? `https://discord.com/events/${guildId}/${event.id}`;

  return {
    id: event.id,
    day,
    month,
    tag,
    mode: isIrl ? 'irl' : 'online',
    title: event.name,
    description: description.length > 160 ? `${description.slice(0, 157)}…` : description,
    href,
    linkLabel: `${getLinkLabel(href)} →`,
    imageUrl: event.image ? `https://cdn.discordapp.com/guild-events/${event.id}/${event.image}.png` : null,
  };
}

async function loadDiscordEvents(guildId: string, botToken: string): Promise<DiscordEventCard[]> {
  const res = await fetch(`${DISCORD_API_BASE}/guilds/${encodeURIComponent(guildId)}/scheduled-events`, {
    headers: { Authorization: `Bot ${botToken}` },
  });
  if (!res.ok) {
    throw new Error(`Discord API error (${res.status}): ${await res.text()}`);
  }
  const events: DiscordScheduledEvent[] = await res.json();

  return events
    .filter((e) => e.status === STATUS_SCHEDULED || e.status === STATUS_ACTIVE)
    .sort((a, b) => new Date(a.scheduled_start_time).getTime() - new Date(b.scheduled_start_time).getTime())
    .slice(0, DISCORD_MAX_EVENTS)
    .map((e) => toCard(guildId, e));
}

/** Upcoming and live scheduled events of the configured Discord server, fetched on every call. Empty when env vars are unset. */
export async function getDiscordEvents(): Promise<DiscordEventCard[]> {
  const guildId = readEnv('DISCORD_GUILD_ID');
  const botToken = readEnv('DISCORD_BOT_TOKEN');
  if (!guildId || !botToken) return [];

  try {
    return await loadDiscordEvents(guildId, botToken);
  } catch (err) {
    console.error('Failed to load Discord events:', err);
    return [];
  }
}

