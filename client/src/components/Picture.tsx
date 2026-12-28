import { useState, type CSSProperties } from 'react';

interface PictureProps { src: string | null | undefined; className?: string; style?: CSSProperties }

function Shown({ src, className, style }: PictureProps & { src: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  // Publishers often refuse pictures to other sites, and needn't know which one this is.
  return <img src={src} alt="" className={className} style={style} referrerPolicy="no-referrer" decoding="async" onError={() => setFailed(true)} />;
}

/** A story's picture. Takes no room if there is none, or it can't be loaded. */
export default function Picture({ src, ...rest }: PictureProps) {
  return src ? <Shown key={src} src={src} {...rest} /> : null;
}
