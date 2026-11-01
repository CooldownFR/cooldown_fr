/**
 * Utility functions for formatting view counts, dates, and durations (French / International)
 */

export function formatViewCount(views: number | undefined): string {
  if (views === undefined || views === null) return '0 vue';
  if (views >= 1_000_000) {
    return `${(views / 1_000_000).toFixed(1).replace(/\.0$/, '')} M de vues`;
  }
  if (views >= 1_000) {
    return `${(views / 1_000).toFixed(1).replace(/\.0$/, '')} k vues`;
  }
  return `${views} vue${views > 1 ? 's' : ''}`;
}

export function formatDuration(duration: string | number | undefined): string {
  if (!duration) return '';

  // If numeric seconds (like in Twitch clips)
  if (typeof duration === 'number') {
    const totalSecs = Math.round(duration);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  // If Twitch string format like "3h24m10s" or "45m12s" or "30s"
  if (typeof duration === 'string') {
    const regex = /(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/;
    const matches = duration.match(regex);
    if (matches && (matches[1] || matches[2] || matches[3])) {
      const hours = matches[1] ? parseInt(matches[1], 10) : 0;
      const mins = matches[2] ? parseInt(matches[2], 10) : 0;
      const secs = matches[3] ? parseInt(matches[3], 10) : 0;

      if (hours > 0) {
        return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
      }
      return `${mins}:${secs.toString().padStart(2, '0')}`;
    }
    return duration;
  }

  return '';
}

export function formatRelativeTime(dateString: string): string {
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';

    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) return "À l'instant";
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes < 60) return `Il y a ${diffInMinutes} min`;
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `Il y a ${diffInHours} h`;
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `Il y a ${diffInDays} j`;
    const diffInWeeks = Math.floor(diffInDays / 7);
    if (diffInWeeks < 4) return `Il y a ${diffInWeeks} sem.`;
    const diffInMonths = Math.floor(diffInDays / 30);
    if (diffInMonths < 12) return `Il y a ${diffInMonths} mois`;
    const diffInYears = Math.floor(diffInDays / 365);
    return `Il y a ${diffInYears} an${diffInYears > 1 ? 's' : ''}`;
  } catch {
    return '';
  }
}

export function formatScheduleDateTime(dateString: string): { day: string; time: string; fullDate: string } {
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
      return { day: 'À venir', time: '', fullDate: '' };
    }

    const day = date.toLocaleDateString('fr-FR', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });

    const time = date.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const fullDate = date.toLocaleString('fr-FR', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    return { day, time, fullDate };
  } catch {
    return { day: 'À venir', time: '', fullDate: '' };
  }
}
