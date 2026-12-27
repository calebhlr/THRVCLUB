import { useEffect, useRef } from 'react';
import type { LessonVideo } from '../../shared/types';
import { buildEmbedUrl, isFinished, PLAYER_ORIGINS, playerHandshake } from '../../shared/video';

/** O player pode ainda não estar pronto no onLoad. Repete o aviso até ele responder, como os scripts oficiais. */
const HANDSHAKE_EVERY_MS = 250;
const HANDSHAKE_TRIES = 40;

export function Player({ video, title, onFinish }: { video: LessonVideo; title: string; onFinish: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const finish = useRef(onFinish);
  finish.current = onFinish;
  const answered = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  const sendHandshake = () => {
    const target = frame.current?.contentWindow;
    // Só a origem certa recebe: as outras são descartadas pelo navegador.
    for (const origin of PLAYER_ORIGINS[video.provider]) target?.postMessage(playerHandshake(video.provider), origin);
  };

  useEffect(() => {
    let done = false;
    answered.current = false;
    const listen = (event: MessageEvent) => {
      if (done || event.source !== frame.current?.contentWindow || !PLAYER_ORIGINS[video.provider].includes(event.origin)) return;
      answered.current = true;
      if (isFinished(video.provider, event.data)) {
        done = true;
        finish.current();
      }
    };
    window.addEventListener('message', listen);
    return () => {
      window.removeEventListener('message', listen);
      window.clearInterval(timer.current);
    };
  }, [video.provider, video.videoId]);

  return (
    <iframe
      ref={frame}
      title={`Vídeo: ${title}`}
      src={buildEmbedUrl(video, window.location.origin)}
      onLoad={() => {
        window.clearInterval(timer.current);
        sendHandshake();
        let tries = 1;
        timer.current = window.setInterval(() => {
          if (answered.current || tries++ >= HANDSHAKE_TRIES) window.clearInterval(timer.current);
          else sendHandshake();
        }, HANDSHAKE_EVERY_MS);
      }}
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      className="aspect-video w-full bg-black"
    />
  );
}
