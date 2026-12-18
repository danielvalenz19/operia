import React from 'react';
import { Img, staticFile } from 'remotion';
import {
  ChevronDown,
  ArrowUpRight,
  ScanBarcode,
  Package,
  ShoppingCart,
  ChartNoAxesColumn,
  Boxes,
  Wallet,
  Users,
} from 'lucide-react';
import { colors as c, daily, industries, operations } from './config';
import {
  abs,
  mid,
  Type,
  Logo,
  Window,
  Layer,
  Venue,
  Cursor,
  Line,
  Plot,
  meta,
  row,
  e,
  rise,
  cash,
} from './elements';

export type Shot = { t: number; v: boolean; duration: number; short: boolean };
const field = { border: '2px solid #bca79b', padding: '17px 23px', borderRadius: 13, fontSize: 29 };
const title = { fontSize: 41, fontWeight: 600, letterSpacing: '-.035em' };
const badge = {
  background: '#dcfce7',
  color: c.green,
  padding: '9px 16px',
  borderRadius: 10,
  fontWeight: 500,
  fontSize: 25,
};
function Flow({ t }: { t: number }) {
  const a = e(t, 0, 1.4);
  return (
    <>
      <div style={{ ...row, ...meta }}>
        Ventas netas<span>3 ventas</span>
      </div>
      <div style={{ fontSize: 78, fontWeight: 600, letterSpacing: '-.05em', marginBottom: 16 }}>
        {cash(298 * a)}
      </div>
      <div
        style={{
          display: 'flex',
          height: 21,
          gap: 4,
          marginBottom: 24,
          borderRadius: 6,
          overflow: 'hidden',
        }}
      >
        {[43, 65, 190].map((n, i) => (
          <div
            key={i}
            style={{
              width: (n / 2.98) * e(t, 0.08 * i, 0.98) + '%',
              background: [c.brand, c.accent, '#51473f'][i],
            }}
          />
        ))}
      </div>
      {['Efectivo', 'Tarjeta y transferencia', 'Ventas a crédito'].map((m, i) => (
        <Line key={i} left={m} right={cash([43, 65, 190][i] * a)} t={t - 0.22 - i * 0.12} />
      ))}
    </>
  );
}
export function Intro({ t, v }: Shot) {
  const end = e(t, 3.22, 1.66),
    p = e(t, 0.05, 1.82),
    x = v ? 540 : 960,
    y = v ? 945 : 530,
    w = v ? 810 : 765;
  return (
    <>
      <div style={{ ...mid(x, y, v ? 995 : 1850, 'scale(' + (0.54 + 0.46 * end) + ')'), opacity: end }}>
        <Img src={staticFile('screens/home.png')} style={{ width: '100%', borderRadius: 20 }} />
      </div>
      {Array.from({ length: 6 }, (_, i) => {
        const angle = ((i % 3) - 1) * 1.04 + (1 - p) * 0.33;
        const side = i < 3 ? -1 : 1;
        const dx = Math.sin(angle) * (v ? 400 : 787),
          dy = side * Math.cos(angle) * (v ? 748 : 385);
        const cardW = v ? 358 : 464;
        return (
          <Layer
            key={i}
            x={x + dx * (1 - end)}
            y={y + (dy + Math.sin(t * 1.9 + i) * 18) * (1 - end)}
            w={cardW}
            t={t - 0.07 * i}
            style={{ opacity: (1 - end) * e(t, 0, 0.55), padding: 26 }}
            pose={
              'rotateX(10deg) rotateY(' +
              -dx / 63 +
              'deg) rotateZ(' +
              angle * side * 10 +
              'deg) scale(' +
              (1 - end * 0.5) +
              ')'
            }
          >
            {i % 3 === 1 ? (
              <>
                <div style={meta}>{i === 1 ? 'Ventas netas' : 'Ventas por día'}</div>
                <Plot values={daily.slice(4, 14)} t={t} w={cardW - 55} h={118} />
              </>
            ) : (
              <>
                <div style={{ ...row, marginBottom: 14, ...meta }}>
                  {i === 0 ? <Boxes /> : <Wallet />}
                  {['Inventario', '', 'Caja', 'Punto de venta', '', 'Cartera'][i]}
                </div>
                <div style={{ fontSize: 36, fontWeight: 600 }}>
                  {['Botiquín portátil', '', 'Q 178.00', 'Gasa estéril', '', 'Q 140.00'][i]}
                </div>
                <div style={{ ...meta, marginTop: 8 }}>
                  {
                    [
                      'BOT-04 · 4 disponibles',
                      '',
                      'Efectivo esperado',
                      'GAS-01 · 66 unidades',
                      '',
                      'Clínica Roble Demo',
                    ][i]
                  }
                </div>
              </>
            )}
          </Layer>
        );
      })}
      <div
        style={{
          ...mid(x, y - 5, w, 'scale(' + (1 + 0.04 * p - end * 0.23) + ')'),
          opacity: 1 - e(t, 3.26, 0.68),
          textAlign: 'center',
        }}
      >
        <div style={{ width: 436, margin: '0 auto 36px' }}>
          <Logo t={t - 0.1} w={436} />
        </div>
        <Type text="Tu negocio. Bajo control." t={t - 0.54} size={113} />
      </div>
    </>
  );
}
export function Dashboard({ t, v }: Shot) {
  const reveal = e(t, 1.5, 0.9),
    zoom = e(t, 2, 4),
    float = rise(t, 1.7, 0.84);
  const x = v ? 540 : 960;
  return (
    <>
      <Type
        text="Todo lo que necesitas. En un solo lugar."
        t={t + 0.24}
        size={v ? 75 : 66}
        style={{ ...abs(v ? 65 : 90, v ? 160 : 63, v ? 950 : 1740), textAlign: 'center' }}
      />
      <Window
        name="home"
        x={x + (v ? 0 : 140 * zoom)}
        y={v ? 776 : 643}
        w={v ? 1030 : 1340}
        pose={
          'rotateX(' +
          (7 - 5 * zoom) +
          'deg) rotateY(' +
          (-12 + 20 * zoom) +
          'deg) scale(' +
          (1 + 0.08 * zoom) +
          ')'
        }
      />
      <Layer
        x={v ? 540 : 495}
        y={v ? 1320 : 560}
        t={t - 1.6}
        w={v ? 850 : 727}
        pose={'rotateY(' + (-10 + 9 * zoom) + 'deg) translateZ(' + float * 45 + 'px)'}
        style={{ opacity: reveal }}
      >
        <Flow t={t - 1.6} />
      </Layer>
      <Layer x={v ? 540 : 1460} y={v ? 1650 : 770} t={t - 3.65} w={v ? 800 : 685} pose="rotateY(-6deg)">
        <div style={{ ...row, ...title, fontSize: 34 }}>
          Inventario actual <Boxes color={c.brand} size={38} />
        </div>
        <Line left="Unidades vendibles" right={Math.round(302 * e(t, 3.75, 0.86))} t={t - 3.65} />
        <Line left="Productos bajo mínimo" right="2" tint t={t - 3.95} />
      </Layer>
    </>
  );
}
function MiniStore({ j, u, v }: { j: number; u: number; v: boolean }) {
  const [label, section, item, reference, value, screen] = industries[j];
  const a = e(u, 0.06, 0.44),
    out = e(u, 0.79, 0.21),
    exit = 1 - out;
  const x = v ? 540 : 960;
  return (
    <div style={{ ...abs(0, 0, '100%', '100%'), opacity: e(u, 0, 0.12) * exit }}>
      <Venue
        index={j}
        x={x - (v ? 0 : 472) * a - out * 160}
        y={v ? 668 : 609}
        w={(v ? 910 : 997) - 140 * a}
        angle={e(u, 0, 1)}
        extra={'scale(' + (1.15 - 0.15 * e(u, 0, 0.4) - out * 0.1) + ')'}
      />
      <div
        style={{
          ...mid(v ? 540 : 486, v ? 1096 : 977, v ? 970 : 855),
          textAlign: 'center',
          fontSize: v ? 68 : 56,
          fontWeight: 600,
          letterSpacing: '-.04em',
          opacity: e(u, 0.06, 0.17),
        }}
      >
        {label}
      </div>
      {j < 4 && (
        <Window
          name={screen}
          x={v ? 540 : 1390}
          y={v ? 1435 : 551}
          w={v ? 918 : 917}
          pose={'rotateY(' + (-16 + 8 * u) + 'deg) rotateX(4deg) scale(' + (0.83 + 0.17 * a) + ')'}
          opacity={e(u, 0.19, 0.28)}
        />
      )}
      <Layer
        x={x + (v ? 0 : 401) * a}
        y={v ? 1492 : 745}
        w={v ? 859 : 809}
        t={(u - 0.22) * 3}
        pose={'rotateY(' + (-7 + 4 * u) + 'deg)'}
        style={{ opacity: e(u, 0.22, 0.2) }}
      >
        <div style={{ ...row, ...title, fontSize: 36, marginBottom: 20 }}>
          {section}
          <ArrowUpRight color={c.brand} size={39} />
        </div>
        <Line
          left={
            <>
              {item}
              <div style={meta}>{reference}</div>
            </>
          }
          right={value}
          tint
          t={3 * u - 0.83}
        />
      </Layer>
    </div>
  );
}
export function Sectors({ t, v, short }: Shot) {
  const bank = short ? [0, 1, 2, 3] : [0, 1, 2, 3, 4, 5, 6];
  const divs = short ? [0, 3.75, 7.5, 11.25, 15] : [0, 3, 6, 9, 12, 13, 14, 15];
  return (
    <>
      <Type
        text="Diferentes negocios. Una sola plataforma."
        t={t + 0.42}
        size={v ? 70 : 67}
        style={{ ...abs(v ? 60 : 80, v ? 122 : 59, v ? 960 : 1760), textAlign: 'center' }}
      />
      {bank.map((j, i) => {
        const u = (t - divs[i] + 0.31) / (divs[i + 1] - divs[i] + 0.59);
        if (u < 0 || u >= 1) return null;
        return <MiniStore key={j} j={j} u={u} v={v} />;
      })}
    </>
  );
}
function Checkout({ t }: { t: number }) {
  const query = 'Botiquín',
    pick = e(t, 1.92, 0.23),
    paid = e(t, 3.98, 0.21);
  return (
    <>
      <div style={{ ...row, ...title, marginBottom: 25 }}>
        Punto de venta <ShoppingCart size={42} color={c.brand} />
      </div>
      <div style={{ ...row, ...field, justifyContent: 'flex-start' }}>
        <ScanBarcode size={34} />
        {query.slice(0, Math.floor(query.length * e(t, 0.03, 1.08)))}
        <span style={{ color: c.brand }}>|</span>
      </div>
      <div style={{ ...row, marginBlock: 24, opacity: e(t, 0.6, 0.47) }}>
        <div style={{ fontSize: 31, fontWeight: 600 }}>
          Botiquín portátil<div style={meta}>BOT-04 · 4 disponibles</div>
        </div>
        <div
          style={{
            ...field,
            background: pick ? '#ffe7d7' : 'white',
            transform: 'scale(' + (1 - 0.06 * Math.sin(Math.PI * pick)) + ')',
          }}
        >
          + Unidad · Q 95.00
        </div>
      </div>
      <div style={{ opacity: e(t, 1.88, 0.4), transform: 'translateY(' + (1 - pick) * 24 + 'px)' }}>
        <Line
          left="Crédito comercial"
          right={
            <span style={row}>
              Clínica Roble Demo <ChevronDown />
            </span>
          }
          t={t - 2.07}
        />
        <Line left="Total a cobrar" right="Q 95.00" t={t - 2.21} />
        <div
          style={{
            background: paid ? c.green : c.brand,
            borderRadius: 14,
            color: 'white',
            textAlign: 'center',
            padding: 20,
            fontSize: 32,
            fontWeight: 500,
            transform: 'scale(' + (1 - 0.04 * Math.sin(paid * Math.PI)) + ')',
          }}
        >
          {paid ? 'Venta registrada' : 'Confirmar venta'}
        </div>
      </div>
      {t < 4.52 && (
        <div style={{ opacity: e(t, 0.6, 0.55) * (1 - e(t, 4.23, 0.25)) }}>
          <Cursor
            x={388 + 225 * e(t, 0.59, 1.25) - 174 * e(t, 2.4, 1.37)}
            y={165 + 94 * e(t, 0.88, 0.99) + 245 * e(t, 2.35, 1.5)}
            t={t < 2.4 ? t - 1.92 : t - 3.98}
          />
        </div>
      )}
    </>
  );
}
function Updated({ i, t }: { i: number; t: number }) {
  const a = e(t, 0.26, 1.16);
  if (i === 1)
    return (
      <>
        <div style={{ ...row, ...title }}>
          Inventario <Package size={43} color={c.brand} />
        </div>
        <div style={{ ...meta, marginBlock: 23 }}>Sucursal principal</div>
        <div style={{ ...row, background: c.bg, padding: 26, borderRadius: 15 }}>
          <b style={{ fontSize: 33 }}>
            Botiquín portátil<div style={meta}>BOT-04</div>
          </b>
          <div style={{ fontSize: 44, fontWeight: 600, color: c.brand }}>
            {Math.round(4 - a)} <span style={meta}>unidades</span>
          </div>
        </div>
        <Line left="Movimiento por venta" right="−1 unidad" t={t - 0.49} />
        <Line left="Existencias anteriores" right="4" t={t - 0.72} />
      </>
    );
  if (i === 2)
    return (
      <>
        <div style={{ ...row, ...title }}>
          Cuentas por cobrar <Users size={42} color={c.brand} />
        </div>
        <p style={{ ...meta, marginBottom: 0 }}>Clínica Roble Demo</p>
        <div style={{ fontSize: 76, fontWeight: 600, letterSpacing: '-.04em', color: c.brand }}>
          {cash(140 + 95 * a)}
        </div>
        <Line left="Saldo anterior" right="Q 140.00" t={t} />
        <Line left="Venta a crédito" right="+ Q 95.00" tint t={t - 0.35} />
      </>
    );
  return (
    <>
      <div style={{ ...row, ...title }}>
        Ventas netas <ChartNoAxesColumn color={c.brand} size={44} />
      </div>
      <div style={{ fontSize: 76, fontWeight: 600, letterSpacing: '-.04em' }}>{cash(298 + 95 * a)}</div>
      <Line left="Ventas a crédito" right={cash(190 + 95 * a)} t={t} />
      <Line left="Transacciones" right={a > 0.55 ? '4' : '3'} t={t - 0.27} />
    </>
  );
}
export function Sale({ t, v }: Shot) {
  const marks = [0, 5, 8.25, 11.5, 15.5];
  return (
    <>
      {operations.map(([verb, , screen], i) => {
        const local = t - marks[i],
          end = t - marks[i + 1],
          a = e(local, -0.18, 0.63),
          b = e(end, -0.25, 0.59);
        if (local < -0.23 || end > 0.35) return null;
        return (
          <div key={verb} style={{ ...abs(0, 0, '100%', '100%'), opacity: a * (1 - b) }}>
            <Window
              name={screen}
              x={(v ? 540 : 690) - b * 210 + (1 - a) * 280}
              y={v ? 804 : 585}
              w={v ? 1240 : 1210}
              pose={
                'rotateY(' + (-13 + local * 2.8) + 'deg) rotateX(6deg) scale(' + (1 + 0.012 * local) + ')'
              }
            />
            <Type
              text={verb}
              t={local + 0.1}
              size={v ? 116 : 93}
              color={c.accent}
              style={{
                ...abs(v ? 15 : 745, v ? 185 : 52, v ? 1050 : 1065),
                textAlign: v ? 'center' : 'right',
              }}
            />
            <Layer
              t={local + 0.05}
              x={v ? 540 : 1353}
              y={v ? 1304 : 618}
              w={v ? 927 : 878}
              pose={'rotateY(' + (-6 + local * 1.55) + 'deg) translateZ(30px)'}
            >
              {i === 0 ? <Checkout t={local} /> : <Updated i={i} t={local} />}
            </Layer>
          </div>
        );
      })}
      <div
        style={{ ...abs(0, v ? 1715 : 1014, '100%'), fontSize: 24, color: '#e2d1c4', textAlign: 'center' }}
      >
        Operación de ejemplo · Farmacia Brisa Demo
      </div>
    </>
  );
}
