import type { LessonVideo } from './types';

const YOUTUBE_ID = /^[\w-]{11}$/;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com']);
const VK_HOSTS = new Set(['vk.com', 'www.vk.com', 'm.vk.com', 'vkvideo.ru', 'www.vkvideo.ru', 'm.vkvideo.ru']);

/** Aceita link do YouTube, link do VK ou o código <iframe> de incorporação dos dois. */
export function parseVideoInput(input: string): LessonVideo | null {
  const source = input.match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i)?.[1] ?? input;
  const text = source.trim().replaceAll('&amp;', '&');
  let url: URL;
  try {
    url = new URL(text.startsWith('//') ? `https:${text}` : /^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname;
  const parts = url.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be' || YOUTUBE_HOSTS.has(host)) {
    const id =
      host === 'youtu.be' ? parts[0]
      : parts[0] === 'watch' ? url.searchParams.get('v')
      : ['embed', 'shorts', 'live'].includes(parts[0] ?? '') ? parts[1]
      : null;
    return id && YOUTUBE_ID.test(id) ? { provider: 'youtube', videoId: id, hash: null } : null;
  }

  if (VK_HOSTS.has(host)) {
    const hash = url.searchParams.get('hash');
    const safeHash = hash && /^[\w-]{1,64}$/.test(hash) ? hash : null;
    const oid = url.searchParams.get('oid');
    const id = url.searchParams.get('id');
    if (parts[0] === 'video_ext.php') {
      return oid && id && /^-?\d+$/.test(oid) && /^\d+$/.test(id)
        ? { provider: 'vk', videoId: `${oid}_${id}`, hash: safeHash }
        : null;
    }
    const match = `${url.pathname}?${url.searchParams.get('z') ?? ''}`.match(/video(-?\d+_\d+)/);
    return match?.[1] ? { provider: 'vk', videoId: match[1], hash: safeHash } : null;
  }
  return null;
}

export function buildEmbedUrl(video: LessonVideo, origin?: string): string {
  if (video.provider === 'youtube') {
    const params = new URLSearchParams({ rel: '0', enablejsapi: '1' });
    if (origin) params.set('origin', origin);
    return `https://www.youtube-nocookie.com/embed/${video.videoId}?${params}`;
  }
  const [oid = '', id = ''] = video.videoId.split('_');
  const params = new URLSearchParams({ oid, id, hd: '2', js_api: '1' });
  if (video.hash) params.set('hash', video.hash);
  return `https://vk.com/video_ext.php?${params}`;
}

/** Link legível para mostrar de volta no formulário do admin. */
export const videoToInput = (video: LessonVideo | null): string =>
  !video ? '' : video.provider === 'youtube' ? `https://www.youtube.com/watch?v=${video.videoId}` : buildEmbedUrl(video);
