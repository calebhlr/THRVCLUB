import { useEffect, useRef } from 'react';
import type { LessonVideo } from '../../shared/types';
import { buildEmbedUrl } from '../../shared/video';

const ORIGINS = { youtube: ['https://www.youtube-nocookie.com', 'https://www.youtube.com'], vk: ['https://vk.com', 'https://vkvideo.ru'] };

/** Lê o aviso de "vídeo terminou" que os players enviam. Se o formato mudar, o botão de concluir continua valendo. */
function isFinished(provider: LessonVideo['provider'], raw: unknown): boolean {
  let data = raw;
  if (typeof raw === 'string') {
    try { data = JSON.parse(raw); } catch { return false; }
  }
  if (typeof data !== 'object' || data === null) return false;
  const message = data as { event?: string; method?: string; info?: unknown; data?: { event?: string } };
  if (provider === 'youtube') {
    const info = message.info;
    return (message.event === 'onStateChange' && info === 0)
      || (message.event === 'infoDelivery' && typeof info === 'object' && info !== null && (info as { playerState?: number }).playerState === 0);
  }
  return message.event === 'finish' || message.method === 'finish' || message.event === 'ended'
    || (message.event === 'video_event' && message.data?.event === 'finish');
}

export function Player({ video, title, onFinish }: { video: LessonVideo; title: string; onFinish: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const finish = useRef(onFinish);
  finish.current = onFinish;

  useEffect(() => {
    let done = false;
    const listen = (event: MessageEvent) => {
      if (done || event.source !== frame.current?.contentWindow || !ORIGINS[video.provider].includes(event.origin)) return;
      if (isFinished(video.provider, event.data)) {
        done = true;
        finish.current();
      }
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [video.provider, video.videoId]);

  return (
    <iframe
      ref={frame}
      title={`Vídeo: ${title}`}
      src={buildEmbedUrl(video, window.location.origin)}
      onLoad={() => {
        // O YouTube só passa a enviar eventos depois deste aviso.
        if (video.provider === 'youtube') frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), 'https://www.youtube-nocookie.com');
      }}
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      className="aspect-video w-full bg-black"
    />
  );
}
