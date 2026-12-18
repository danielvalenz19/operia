import React from 'react';
import { Sparkles, ArrowRight, ChartNoAxesCombined } from 'lucide-react';
import { colors as c, daily, industries } from './config';
import type { Shot } from './scenes';
import {
  Layer,
  Venue,
  Type,
  Window,
  Plot,
  Line,
  Logo,
  abs,
  mid,
  e,
  rise,
  cash,
  row,
  meta,
  cl,
} from './elements';

const stats = [
  [
    ['Sucursal principal', 82460],
    ['Sucursal Jardines', 42990],
  ],
  [
    ['Botiquín portátil', 22800],
    ['Termómetro digital', 16120],
    ['Gasa estéril', 11750],
  ],
] as const;
function Bars({ t, id }: { t: number; id: number }) {
  const rows = stats[id];
  return (
    <>
      <div style={{ fontSize: 33, fontWeight: 600, marginBottom: 15 }}>
        {id ? 'Ranking POS' : 'Ventas netas por sucursal'}
      </div>
      {rows.map(([name, value], i) => (
        <div key={name} style={{ marginTop: 16 }}>
          <div style={{ ...row, fontSize: 26 }}>
            {name}
            <b>{cash(value)}</b>
          </div>
          <div style={{ height: 10, borderRadius: 6, background: c.bg, marginTop: 8 }}>
            <div
              style={{
                background: c.brand,
                borderRadius: 6,
                height: 10,
                width: ((100 * value) / rows[0][1]) * e(t, i * 0.18, 0.8) + '%',
              }}
            />
          </div>
        </div>
      ))}
    </>
  );
}
export function Analytics({ t, v, short }: Shot) {
  const x = v ? 540 : 960,
    swap = e(t, 3.8, 1.1),
    focus = short ? 0 : e(t, 8.25, 0.98),
    progress = e(t, 0.15, 1.64);
  return (
    <>
      <Type
        text="Tus datos. Mejores decisiones."
        t={t + 0.4}
        size={v ? 82 : 80}
        style={{ ...abs(50, v ? 146 : 62, v ? 980 : 1820), textAlign: 'center' }}
      />
      <Window
        name="analytics"
        x={x}
        y={v ? 905 : 656}
        w={v ? 1030 : 1400}
        pose={'rotateY(' + (12 - 2 * t) + 'deg) rotateX(8deg)'}
        opacity={0.58 * (1 - swap)}
      />
      <Layer
        t={t + 0.18}
        x={x - (v ? 0 : 390) * swap}
        y={v ? 740 : 557}
        w={v ? 960 : 1050}
        style={{ opacity: 1 - 0.73 * focus }}
        pose={'rotateY(' + (-7 + swap * 14) + 'deg) scale(' + (1 + 0.035 * Math.sin(t) - 0.08 * swap) + ')'}
      >
        <div style={{ ...row, fontSize: 34, fontWeight: 600 }}>
          Ventas netas <ChartNoAxesCombined color={c.brand} size={46} />
        </div>
        <div style={{ ...row, marginBlock: 12 }}>
          <b style={{ fontSize: 67, letterSpacing: '-.048em' }}>
            Q {Math.round(125450 * progress).toLocaleString('en-US')}
          </b>
          <span style={{ fontSize: 31, color: c.green, fontWeight: 600 }}>
            +{(18.4 * progress).toFixed(1)} %
          </span>
        </div>
        <div style={{ ...meta, marginBottom: 21 }}>Últimos 30 días frente al período anterior</div>
        <Plot t={t - 0.1} values={daily} w={v ? 877 : 971} h={207} />
        <div style={{ ...row, ...meta, marginTop: 13 }}>
          <span>Día 1</span>
          <span>Día 30</span>
        </div>
      </Layer>
      {[0, 1].map((i) => (
        <Layer
          key={i}
          t={t - 3.86 - 0.56 * i}
          x={v ? 540 : 1431}
          y={v ? 1374 + i * 325 - e(t, 5.9, 0.64) * 136 : 396 + 338 * i}
          w={v ? 864 : 740}
          style={{ opacity: e(t, 3.94 + i * 0.48, 0.5) * (1 - focus) }}
          pose="rotateY(-6deg)"
        >
          <Bars t={t - 4 - i * 0.6} id={i} />
        </Layer>
      ))}
      {!short && (
        <Layer
          t={t - 8.19}
          x={x}
          y={v ? 1090 : 587}
          w={v ? 930 : 1160}
          style={{ opacity: focus }}
          pose={'rotateX(' + (5 - 5 * focus) + 'deg)'}
        >
          <div style={{ ...row, fontSize: 40, fontWeight: 600 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
              <Sparkles color={c.brand} size={44} />
              Cuadrevo Intelligence
            </span>
            <span style={{ ...meta, fontSize: 22 }}>Simulación</span>
          </div>
          <div style={{ ...meta, marginBlock: 20 }}>¿Qué requiere atención hoy?</div>
          <Line t={t - 8.88} left="Productos bajo mínimo" right="2" tint />
          <Line t={t - 9.2} left="Clientes con saldo pendiente" right="12" tint />
          <div
            style={{
              opacity: e(t, 9.47, 0.52),
              padding: 24,
              background: c.bg,
              borderRadius: 16,
              fontSize: 32,
              marginTop: 10,
            }}
          >
            Revisá las existencias antes de reponer y priorizá los cobros vencidos.
          </div>
        </Layer>
      )}
      <div style={{ ...abs(0, v ? 1775 : 999, '100%'), ...meta, textAlign: 'center', fontSize: 23 }}>
        Datos demostrativos
      </div>
    </>
  );
}
export function Network({ t, v }: Shot) {
  const cx = v ? 540 : 960,
    cy = v ? 1050 : 597;
  const end = e(t, 7.82, 2.13);
  const centers = v
    ? [
        [258, 555],
        [817, 555],
        [277, 842],
        [819, 842],
        [267, 1325],
        [812, 1325],
        [540, 1556],
      ]
    : [
        [353, 364],
        [958, 333],
        [1568, 364],
        [1615, 742],
        [1230, 876],
        [700, 876],
        [288, 739],
      ];
  return (
    <>
      <Type
        text="Una plataforma que crece contigo."
        t={t + 0.28}
        size={v ? 78 : 70}
        style={{ ...abs(70, v ? 136 : 54, v ? 940 : 1780), textAlign: 'center', opacity: 1 - end }}
      />
      <svg style={abs(0, 0, '100%', '100%')}>
        {centers.map(([x, y], i) => {
          const p = e(t, 0.4 + i * 0.21, 1.04) * (1 - end);
          const a = (t / 1.72 + i / 7) % 1;
          return (
            <g key={i} opacity={p}>
              <path
                stroke="#dc8c62"
                strokeWidth={3}
                pathLength="1"
                strokeDasharray="1"
                strokeDashoffset={1 - p}
                d={'M' + cx + ' ' + cy + 'L' + x + ' ' + y}
              />
              <circle cx={cx + (x - cx) * a} cy={cy + (y - cy) * a} r={7} fill={c.brand} />
            </g>
          );
        })}
      </svg>
      {centers.map(([x, y], i) => {
        const p = rise(t, 0.12 * i, 0.99) * (1 - end);
        if (!p) return null;
        return (
          <Venue
            key={i}
            index={i}
            x={cx + (x - cx) * p}
            y={cy + (y - cy) * p + Math.sin(t * 1.5 + i) * 10}
            angle={0.5 + 0.49 * Math.sin(0.55 * t + i)}
            w={(v ? 337 : 390) * p}
            opacity={cl(p * 2)}
          />
        );
      })}
      <div
        style={{
          ...mid(cx, cy - (v ? 80 : 57) * end, v ? 481 : 575, 'scale(' + (1 + 0.32 * end) + ')'),
          background: 'white',
          borderRadius: 33,
          boxShadow: '0 22px 52px #55260f22',
          padding: 34,
        }}
      >
        <Logo t={t + 0.3} w={v ? 413 : 507} />
      </div>
    </>
  );
}
export function End({
  t,
  v,
  duration,
  short,
  solo,
}: {
  t: number;
  v: boolean;
  duration: number;
  short: boolean;
  solo: boolean;
}) {
  const w = v ? 842 : 923;
  return (
    <div style={{ ...abs(0, 0, '100%', '100%'), textAlign: 'center', color: 'white' }}>
      <div
        style={mid(v ? 540 : 960, solo ? 540 : v ? 784 : 426, w, 'scale(' + (1 + 0.022 * e(t, 1, 4)) + ')')}
      >
        <Logo w={w} t={t + 0.14} light />
      </div>
      {!solo && (
        <>
          <Type
            text="Todo tu negocio. Bajo control."
            size={v ? 75 : 72}
            color="white"
            t={t - 0.64}
            style={abs(v ? 62 : 160, v ? 975 : 591, v ? 956 : 1600)}
          />
          <div
            style={{
              ...mid(v ? 540 : 960, v ? 1320 : 806, 770),
              ...row,
              justifyContent: 'center',
              color: c.accent,
              fontWeight: 500,
              fontSize: v ? 48 : 41,
              opacity: e(t, short ? 1.33 : 1.7, 0.47),
            }}
          >
            Solicita una demostración.{' '}
            <ArrowRight size={48} style={{ transform: 'translateX(' + 8 * Math.sin(t * 2.8) + 'px)' }} />
          </div>
        </>
      )}
    </div>
  );
}
