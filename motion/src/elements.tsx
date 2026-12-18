import React, { type CSSProperties as Style, type ReactNode } from 'react';
import { Img, staticFile, spring } from 'remotion';
import { colors as c } from './config';
export const cl = (v: number) => Math.min(1, Math.max(0, v));
export const e = (t: number, start = 0, d = 1) => {
  const v = cl((t - start) / d);
  return v * v * (3 - 2 * v);
};
export const rise = (t: number, start = 0, d = 0.6) =>
  spring({
    fps: 30,
    frame: (t - start) * 30,
    durationInFrames: Math.round(30 * d),
    config: { damping: 19, stiffness: 125, mass: 1 },
  });
export const cash = (n: number) =>
  'Q ' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const abs = (
  left: number | string,
  top: number | string,
  width?: number | string,
  height?: number | string,
): Style => ({ position: 'absolute', left, top, width, height });
export const mid = (x: number, y: number, w: number, pose = ''): Style => ({
  ...abs(x, y, w),
  transform: 'translate(-50%,-50%) ' + pose,
});
export const card: Style = {
  background: 'white',
  borderRadius: 26,
  boxShadow: '0 40px 85px -30px #4b200f45, 0 5px 14px #4b200f0c',
  padding: 38,
  border: '1px solid ' + c.rule,
  overflow: 'hidden',
};
export const row: Style = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 16,
};
export const meta: Style = { color: c.muted, fontSize: 25, fontWeight: 400 };
export function Type({
  text,
  t,
  size,
  color = c.text,
  style,
}: {
  text: string;
  t: number;
  size: number;
  color?: string;
  style?: Style;
}) {
  return (
    <div
      style={{
        fontSize: size,
        lineHeight: 1.12,
        fontWeight: 600,
        letterSpacing: '-.049em',
        textWrap: 'balance',
        color,
        ...style,
      }}
    >
      {text.split(' ').map((word, i) => {
        const a = rise(t, i * 0.056, 0.58);
        return (
          <React.Fragment key={i}>
            <span
              style={{
                display: 'inline-block',
                overflow: 'hidden',
                verticalAlign: 'bottom',
                paddingBottom: '.12em',
                marginBottom: '-.12em',
              }}
            >
              <span style={{ display: 'inline-block', transform: 'translateY(' + (1 - a) * 125 + '%)' }}>
                {word}
              </span>
            </span>{' '}
          </React.Fragment>
        );
      })}
    </div>
  );
}
export function Logo({ t, w, light = false }: { t: number; w: number; light?: boolean }) {
  const a = rise(t, 0.32, 0.78);
  return (
    <div
      style={{
        position: 'relative',
        width: w,
        height: (w * 80) / 343,
        transform: 'translateX(' + (1 - a) * w * 0.39 + 'px)',
      }}
    >
      <Img
        src={staticFile('brand/logos/cuadrevo-' + (light ? 'invertido' : 'principal') + '.svg')}
        style={{ ...abs(0, 0, '100%'), clipPath: 'inset(0 ' + 76 * (1 - a) + '% 0 22%)' }}
      />
      <svg viewBox="0 0 343 80" width={w} style={abs(0, 0)}>
        <g transform="translate(7 5) scale(1.09375)" fill={light ? c.accent : c.brand}>
          {[42, 52, 31].map((width, i) => {
            const p = rise(t, i * 0.08, 0.52);
            return <rect key={i} x={6} y={8 + i * 19} width={width * p} height={10} rx="3" />;
          })}
          <circle cx={51} cy={51 - 48 * (1 - rise(t, 0.28, 0.58))} r={7 * rise(t, 0.24, 0.45)} />
        </g>
      </svg>
    </div>
  );
}
export function Window({
  name,
  x,
  y,
  w,
  pose = '',
  opacity = 1,
}: {
  name: string;
  x: number;
  y: number;
  w: number;
  pose?: string;
  opacity?: number;
}) {
  return (
    <div
      style={{
        ...mid(x, y, w, 'perspective(2300px) ' + pose),
        borderRadius: 21,
        boxShadow: '0 46px 90px -28px #2c140b50,0 4px 14px #2c140b12',
        overflow: 'hidden',
        opacity,
      }}
    >
      <Img src={staticFile('screens/' + name + '.png')} style={{ width: '100%', display: 'block' }} />
    </div>
  );
}
export function Layer({
  x,
  y,
  w,
  t = 1,
  pose = '',
  children,
  style,
}: {
  x: number;
  y: number;
  w: number;
  t?: number;
  pose?: string;
  children: ReactNode;
  style?: Style;
}) {
  const p = rise(t, 0, 0.54);
  return (
    <div
      style={{
        ...card,
        ...mid(x, y + (1 - p) * 80, w, 'perspective(2000px) ' + pose + ' scale(' + (0.9 + p * 0.1) + ')'),
        opacity: cl(p),
        ...style,
      }}
    >
      {children}
    </div>
  );
}
export function Line({
  t,
  left,
  right,
  tint = false,
}: {
  t: number;
  left: ReactNode;
  right: ReactNode;
  tint?: boolean;
}) {
  const p = e(t, 0, 0.29);
  return (
    <div
      style={{
        ...row,
        opacity: p,
        transform: 'translateX(' + (1 - p) * 35 + 'px)',
        fontSize: 28,
        borderTop: '1px solid ' + c.rule,
        padding: '19px 0',
      }}
    >
      <div>{left}</div>
      <b style={{ fontSize: 30, color: tint ? c.brand : c.text, fontWeight: 600 }}>{right}</b>
    </div>
  );
}
export function Venue({
  index,
  x,
  y,
  w,
  angle,
  opacity = 1,
  extra = '',
}: {
  index: number;
  x: number;
  y: number;
  w: number;
  angle: number;
  opacity?: number;
  extra?: string;
}) {
  return (
    <div style={{ ...mid(x, y, w, extra), opacity }}>
      <div
        style={{
          ...abs('12%', '69%', '76%', '17%'),
          background: '#3f1a0d38',
          borderRadius: '50%',
          filter: 'blur(32px)',
        }}
      />
      <Img
        src={staticFile('sets/' + index + '-' + Math.round(cl(angle) * 31) + '.png')}
        style={{ position: 'relative', width: '100%', display: 'block' }}
      />
    </div>
  );
}
export function Cursor({ x, y, t }: { x: number; y: number; t: number }) {
  const tap = e(t, 0, 0.36);
  return (
    <div style={{ ...abs(x, y, 68, 80), pointerEvents: 'none' }}>
      <div
        style={{
          ...mid(0, 0, 106, 'scale(' + tap + ')'),
          height: 106,
          opacity: 1 - tap,
          borderRadius: 100,
          border: '5px solid ' + c.accent,
        }}
      />
      <svg
        width="61"
        height="70"
        viewBox="0 0 60 70"
        style={{
          filter: 'drop-shadow(0px 5px 4px #28160b50)',
          transformOrigin: '0 0',
          transform: 'scale(' + (1 - 0.22 * Math.sin(Math.PI * tap)) + ')',
        }}
      >
        <path
          d="M3 4L51 38L30 40L19 61Z"
          fill="#292420"
          stroke="white"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
export function Plot({ t, values, w, h }: { t: number; values: number[]; w: number; h: number }) {
  const m = Math.max(...values),
    pts = values.map((v, i) => [(i * w) / (values.length - 1), h - (v / m) * (h - 14)]);
  const l = 'M' + pts.map((p) => p.join(',')).join(' L');
  const a = e(t, 0, 1.65),
    n = a * (values.length - 1),
    point = pts[Math.floor(n)],
    next = pts[Math.ceil(n)];
  return (
    <svg width={w} height={h + 9} style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={c.accent} stopOpacity=".44" />
          <stop offset="1" stopColor={c.accent} stopOpacity=".02" />
        </linearGradient>
      </defs>
      {[0.2, 0.6, 1].map((v) => (
        <path key={v} d={'M0 ' + v * h + 'h' + w} stroke={c.rule} strokeWidth="2" strokeDasharray="6 8" />
      ))}
      <g style={{ clipPath: 'inset(0 ' + (100 - a * 100) + '% 0 0)' }}>
        <path d={l + ' L' + w + ',' + h + ' H0Z'} fill="url(#area)" />
        <path d={l} stroke={c.brand} strokeWidth="6" strokeLinejoin="round" fill="none" />
      </g>
      <circle
        cx={a * w}
        cy={point[1] + (next[1] - point[1]) * (n % 1)}
        r="10"
        stroke="white"
        strokeWidth="4"
        fill={c.brand}
      />
    </svg>
  );
}
