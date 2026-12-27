import { useState } from 'react';

const TINTS = ['#3b2230', '#22304a', '#1f3a38', '#42302a', '#322b52', '#2f3a24'];
const tintFor = (text: string) => TINTS[[...text].reduce((sum, char) => sum + char.charCodeAt(0), 0) % TINTS.length];

/** Capa do curso. Sem imagem (ou se ela falhar), o próprio título vira a capa. */
export function Cover({ title, category, url, className = '' }: { title: string; category: string; url: string | null; className?: string }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (url && url !== failedUrl) {
    return <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedUrl(url)} className={`aspect-video w-full object-cover ${className}`} />;
  }
  return (
    <div aria-hidden className={`@container aspect-video w-full overflow-hidden ${className}`} style={{ background: tintFor(category + title) }}>
      <div className="flex h-full items-end p-[7cqw] text-[10.5cqw] leading-[0.98] font-extrabold tracking-[-0.035em]"><span className="line-clamp-3 pb-[0.12em]">{title}</span></div>
    </div>
  );
}
