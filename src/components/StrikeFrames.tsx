// 戰鬥動作的分解圖：每個姿勢各畫一張、疊在一起，出招時只切換顯示哪一張。
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { STRIKE_BOX, specKey, type FigureSpec, type StrikeFrame } from '../figure/spec.ts';
import { figureImage } from '../figure/useFigure.ts';

type Doll = Omit<Extract<FigureSpec, { kind: 'strike' }>, 'frame'>;
type Urls = Partial<Record<StrikeFrame, string>>;

export interface StrikeHandle {
  /** 換成某個姿勢；還沒畫好的先用待機姿勢代替 */
  show: (frame: StrikeFrame) => void;
}

/** 依序畫出每個姿勢，待機姿勢最先畫，畫好一張就能用一張 */
export function useStrikeImages(doll: Doll | null, frames: StrikeFrame[]): { urls: Urls; failed: boolean } {
  const id = doll ? specKey({ ...doll, frame: 'guard' }) : '';
  const list = frames.join();
  const [state, set] = useState<{ id: string; urls: Urls; failed: boolean }>({ id, urls: {}, failed: false });
  useEffect(() => {
    if (!doll) return;
    let live = true;
    void (async () => {
      try {
        for (const frame of frames) {
          const url = await figureImage({ ...doll, frame });
          if (!live) return;
          set((s) => ({ id, urls: { ...(s.id === id ? s.urls : {}), [frame]: url }, failed: false }));
        }
      } catch {
        if (live) set({ id, urls: {}, failed: true });
      }
    })();
    return () => {
      live = false;
    };
    // doll 的內容由 id 決定，frames 由 list 決定
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, list]);
  return state;
}

export function StrikeFrames({ urls, ref }: { urls: Urls; ref?: Ref<StrikeHandle> }) {
  const nodes = useRef(new Map<StrikeFrame, SVGImageElement>());
  const now = useRef<StrikeFrame>('guard');
  const paint = () => {
    const shown = nodes.current.has(now.current) ? now.current : 'guard';
    for (const [f, el] of nodes.current) el.style.visibility = f === shown ? 'visible' : 'hidden';
  };
  useImperativeHandle(ref, () => ({
    show: (frame) => {
      if (frame === now.current) return;
      now.current = frame;
      paint();
    },
  }), []);
  useEffect(paint, [urls]);
  return (
    <>
      {(Object.entries(urls) as [StrikeFrame, string][]).map(([f, url]) => (
        <image
          key={f}
          ref={(el) => {
            if (el) nodes.current.set(f, el);
            else nodes.current.delete(f);
          }}
          href={url}
          x={STRIKE_BOX.x}
          y={STRIKE_BOX.y}
          width={STRIKE_BOX.w}
          height={STRIKE_BOX.h}
          visibility={f === 'guard' ? 'visible' : 'hidden'}
        />
      ))}
    </>
  );
}
