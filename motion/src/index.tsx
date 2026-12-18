import React from 'react';
import {
  Composition,
  AbsoluteFill,
  Audio,
  registerRoot,
  useCurrentFrame,
  staticFile,
  delayRender,
  continueRender,
  cancelRender,
} from 'remotion';
import { Intro, Dashboard, Sectors, Sale } from './scenes';
import { Analytics, Network, End } from './finale';
import { e } from './elements';
import { colors as c, cuts, type Edit } from './config';

const wait = delayRender('Poppins');
Promise.all(
  ['Regular', 'Medium', 'SemiBold', 'Bold'].map(async (name, i) => {
    const face = await new FontFace(
      'Poppins',
      'url(' + staticFile('brand/fonts/Poppins-' + name + '.ttf') + ')',
      { weight: String(400 + i * 100) },
    ).load();
    document.fonts.add(face);
  }),
)
  .then(() => continueRender(wait))
  .catch(cancelRender);
const stages = [Intro, Dashboard, Sectors, Sale, Analytics, Network, End];
const length = (id: Edit) => cuts[id].reduce((a, b) => a + b, 0);
function Film({ id }: { id: Edit }) {
  const now = useCurrentFrame() / 30,
    v = id === 'Vertical',
    short = id === 'Corto',
    solo = id === 'Logo';
  let start = 0;
  return (
    <AbsoluteFill
      style={{
        backgroundColor: c.bg,
        fontFamily: 'Poppins',
        fontVariantNumeric: 'tabular-nums',
        color: c.text,
      }}
    >
      <style>{'*{box-sizing:border-box} b,strong{font-weight:600}'}</style>
      <Audio src={staticFile('score-' + length(id) + '.wav')} />
      {stages.map((Scene, i) => {
        const d = cuts[id][i],
          s = start;
        start += d;
        const local = now - s;
        const overlap = id === 'Film' ? 0.49 : 0.26;
        if (!d || local < 0 || local >= d + overlap) return null;
        const t = Math.min(local / d, 1) * cuts.Film[i];
        const a = s === 0 ? 1 : e(local, 0, overlap);
        const dark = i === 3 || i === 6;
        return (
          <AbsoluteFill
            key={i}
            style={{
              background: dark ? c.dark : i === 2 ? '#ffefe4' : c.bg,
              overflow: 'hidden',
              clipPath: a === 1 ? 'none' : 'circle(' + a * 130 + '% at ' + (i % 2 ? 86 : 14) + '% 53%)',
            }}
          >
            <Scene t={t} duration={d} v={v} short={short} solo={solo} />
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
}
const Root = () => (
  <>
    {(Object.keys(cuts) as Edit[]).map((id) => (
      <Composition
        key={id}
        id={id}
        component={Film}
        defaultProps={{ id }}
        durationInFrames={length(id) * 30}
        fps={30}
        width={id === 'Vertical' ? 1080 : 1920}
        height={id === 'Vertical' ? 1920 : 1080}
      />
    ))}
  </>
);
registerRoot(Root);
