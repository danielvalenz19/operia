import React, { useLayoutEffect } from 'react';
import { createRoot, useThree, extend } from '@react-three/fiber';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const chalk = '#fffaf2',
  paper = '#e6ded4',
  ink = '#38312d',
  clay = '#e4571c',
  amber = '#ffac61',
  sea = '#478984',
  glass = '#85b5be',
  kraft = '#c38b53',
  dark = '#262427';
const geo = new Map<string, T.BufferGeometry>(),
  mat = new Map<string, T.Material>();
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
type XYZ = [number, number, number];
function B({
  p,
  d,
  c = chalk,
  a = [0, 0, 0],
  r = 0.035,
  round = false,
}: {
  p: XYZ;
  d: XYZ;
  c?: string;
  a?: XYZ;
  r?: number;
  round?: boolean;
}) {
  const k = [...d, r, round].join(',');
  if (!geo.has(k))
    geo.set(
      k,
      round
        ? new T.CylinderGeometry(d[0] / 2, d[0] / 2, d[1], 24)
        : new RoundedBoxGeometry(...d, 1, Math.min(r, ...d.map((x) => x * 0.42))),
    );
  if (!mat.has(c)) mat.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.64, metalness: 0.035 }));
  return (
    <mesh
      geometry={geo.get(k)}
      material={mat.get(c)}
      castShadow
      receiveShadow
      position={p}
      rotation={a}
      dispose={null}
    />
  );
}
function Parcel({ p }: { p: XYZ }) {
  return (
    <group position={p}>
      <B p={[0, 0.33, 0]} d={[0.89, 0.66, 0.72]} c={kraft} />
      <B p={[0, 0.34, 0]} d={[0.14, 0.67, 0.73]} c="#f0c893" />
      <B p={[-0.23, 0.23, 0.369]} d={[0.23, 0.15, 0.02]} />
      <B p={[-0.23, 0.24, 0.38]} d={[0.16, 0.02, 0.01]} c={ink} />
    </group>
  );
}
function Terminal({ p }: { p: XYZ }) {
  return (
    <group position={p}>
      <B p={[0, 0.04, 0]} d={[0.54, 0.08, 0.4]} c={ink} />
      <B p={[0, 0.29, 0]} d={[0.11, 0.5, 0.12]} c={dark} />
      <group position={[0, 0.56, 0.05]} rotation={[-0.22, 0, 0]}>
        <B p={[0, 0, 0]} d={[0.92, 0.62, 0.1]} c={ink} />
        <B p={[0, 0, 0.062]} d={[0.81, 0.52, 0.02]} c={chalk} />
        {[0.41, 0.62, 0.3].map((l, i) => (
          <B
            key={i}
            p={[-0.32 + l / 2, 0.13 - i * 0.13, 0.08]}
            d={[l, 0.065, 0.018]}
            c={i === 0 ? clay : ink}
          />
        ))}
      </group>
    </group>
  );
}
function Sign({ type }: { type: number }) {
  return (
    <group position={[0, 3.33, -1.56]}>
      <B p={[0, 0, 0]} d={[5.8, 0.72, 0.17]} c={type === 0 ? sea : clay} r={0.08} />
      {type === 0 ? (
        <>
          <B p={[0, 0, 0.12]} d={[0.52, 0.17, 0.08]} />
          <B p={[0, 0, 0.12]} d={[0.17, 0.52, 0.08]} />
        </>
      ) : (
        <>
          {[0.61, 0.8, 0.47].map((w, i) => (
            <B key={i} p={[-0.4 + w / 2, 0.18 - i * 0.18, 0.12]} d={[w, 0.1, 0.065]} />
          ))}
          <B p={[0.29, -0.18, 0.12]} d={[0.16, 0.16, 0.065]} r={0.08} />
        </>
      )}
    </group>
  );
}
function Display({ type }: { type: number }) {
  return (
    <>
      <B p={[0, 1.77, -1.76]} d={[6, 3.66, 0.24]} c={paper} />
      <Sign type={type} />
      {[-1.42, 1.42].map((x, j) => (
        <group key={j} position={[x, 0, -1.15]}>
          <B p={[0, 0.33, 0]} d={[2.72, 0.66, 0.74]} c={ink} />
          {[-1.33, 1.33].map((side) => (
            <B key={side} p={[side, 1.74, 0]} d={[0.08, 2.46, 0.67]} c={chalk} />
          ))}
          {range(3).map((i) => (
            <group key={i} position={[0, 0.68 + i * 0.76, 0]}>
              <B p={[0, 0, 0]} d={[2.7, 0.085, 0.8]} />
              {range(type === 2 ? 4 : 7).map((k) => {
                const c = [clay, amber, sea, chalk, glass, ink][(Math.floor(k / 2) + i + 2 * j) % 6];
                const jar = type === 0 && (k + i) % 3 === 1;
                return (
                  <group
                    key={k}
                    position={[(k - (type === 2 ? 1.5 : 3)) * (type === 2 ? 0.59 : 0.35), 0.05, 0.06]}
                  >
                    {type === 2 ? (
                      <>
                        <B p={[0, 0.29, 0]} d={[0.35, 0.54, 0.09]} c={ink} a={[-0.18, 0, 0]} />
                        <B p={[0, 0.3, 0.054]} d={[0.29, 0.46, 0.03]} c={c} a={[-0.18, 0, 0]} />
                      </>
                    ) : type === 5 ? (
                      <>
                        <B p={[0, 0.24, 0]} d={[0.08, 0.44, 0.11]} c={amber} />
                        <B p={[0, 0.46, 0]} d={[0.24, 0.14, 0.16]} c={ink} />
                      </>
                    ) : (
                      <>
                        <B p={[0, 0.23, 0]} d={[0.27, 0.41, 0.32]} c={type === 4 ? c : chalk} round={jar} />
                        <B p={[0, 0.18, 0]} d={[0.28, 0.12, 0.33]} c={type === 4 ? chalk : c} round={jar} />
                        <B
                          p={[0, 0.45, 0]}
                          d={[jar ? 0.2 : 0.27, jar ? 0.1 : 0.055, 0.31]}
                          c={c}
                          round={jar}
                        />
                      </>
                    )}
                  </group>
                );
              })}
            </group>
          ))}
        </group>
      ))}
      <B p={[0, 0.58, 1.05]} d={[5, 1.16, 1.05]} c={type === 0 ? sea : ink} r={0.1} />
      <B p={[0, 1.21, 1.05]} d={[5.15, 0.15, 1.18]} c={chalk} />
      <Terminal p={[1.53, 1.29, 1]} />
      {type === 2 ? (
        <>
          <B p={[-1.17, 1.34, 1]} d={[1.43, 0.08, 0.8]} c={paper} />
          <B p={[-1.17, 1.79, 0.63]} d={[1.43, 0.93, 0.06]} c={ink} a={[-0.15, 0, 0]} />
          <B p={[-1.17, 1.8, 0.67]} d={[1.34, 0.82, 0.04]} c={glass} a={[-0.15, 0, 0]} />
          <B p={[0.25, 1.6, 1]} d={[0.36, 0.63, 0.11]} c={clay} a={[-0.28, 0, 0]} />
        </>
      ) : type === 0 ? (
        range(3).map((i) => (
          <group key={i} position={[-1.66 + i * 0.39, 1.29, 1]}>
            <B p={[0, 0.2, 0]} d={[0.33, 0.41, 0.33]} round />
            <B p={[0, 0.44, 0]} d={[0.28, 0.1, 0.28]} c={clay} round />
            <B p={[0, 0.19, 0]} d={[0.338, 0.15, 0.33]} c={sea} round />
          </group>
        ))
      ) : (
        <Parcel p={[-1.34, 1.3, 1]} />
      )}
      {type >= 4 &&
        range(10).map((i) => (
          <group key={i} position={[-2.7 + 0.6 * i, 3, -0.85]}>
            <B p={[0, 0, 0]} d={[0.6, 0.12, 1.55]} c={i % 2 ? chalk : clay} a={[0.3, 0, 0]} />
            <B p={[0, -0.36, 0.75]} d={[0.6, 0.32, 0.13]} c={i % 2 ? chalk : clay} r={0.07} />
          </group>
        ))}
    </>
  );
}
function Gas() {
  return (
    <>
      <B p={[-0.05, 1.18, -1.62]} d={[5.53, 2.35, 0.85]} c={chalk} />
      {range(5).map((i) => (
        <B key={i} p={[-2.17 + i * 1.06, 1.1, -1.15]} d={[0.94, 1.63, 0.06]} c={i === 3 ? ink : glass} />
      ))}
      <B p={[0, 2.38, -1.5]} d={[5.8, 0.27, 1.25]} c={ink} />
      <B p={[0, 3.37, -0.44]} d={[6.42, 0.32, 3.1]} c={clay} r={0.1} />
      <B p={[0, 3.55, -0.44]} d={[6.39, 0.11, 3.05]} />
      {[-2, 1.86].map((x) => (
        <group key={x} position={[x, 0, 0.03]}>
          <B p={[0, 1.6, -0.39]} d={[0.28, 3.2, 0.3]} c={ink} />
          <B p={[0, 0.1, 0]} d={[1.34, 0.23, 1.22]} c={paper} />
          <B p={[0, 0.96, 0]} d={[0.92, 1.65, 0.66]} c={clay} />
          <B p={[0, 1.59, 0]} d={[1, 0.8, 0.72]} c={chalk} />
          <B p={[0, 1.67, 0.38]} d={[0.74, 0.31, 0.05]} c={ink} />
          <B p={[0, 1.68, 0.41]} d={[0.5, 0.06, 0.03]} c={amber} />
          <B p={[0.58, 1.05, 0]} d={[0.12, 1, 0.13]} c={dark} />
          <B p={[0.47, 0.54, 0]} d={[0.35, 0.12, 0.13]} c={dark} />
        </group>
      ))}
      <group position={[-0.42, 0, 1.67]}>
        <B p={[0, 0.55, 0]} d={[3.16, 0.68, 1.28]} c={chalk} r={0.23} />
        <B p={[-0.14, 0.99, 0]} d={[1.85, 0.68, 1.16]} c={ink} r={0.24} />
        <B p={[-0.14, 1.32, 0]} d={[1.51, 0.1, 1]} c={chalk} />
        {[-1, 1].map((x) => (
          <group key={x}>
            <B p={[x, 0.39, 0.61]} d={[0.72, 0.27, 0.72]} c={dark} round a={[Math.PI / 2, 0, 0]} />
            <B p={[x, 0.39, 0.76]} d={[0.36, 0.03, 0.36]} c={paper} round a={[Math.PI / 2, 0, 0]} />
          </group>
        ))}
        <B p={[1.55, 0.67, 0]} d={[0.08, 0.14, 1]} c={amber} />
      </group>
    </>
  );
}
function Warehouse() {
  return (
    <>
      {[-2.83, 0, 2.83].map((x) => (
        <B key={x} p={[x, 1.8, -1.3]} d={[0.16, 3.6, 1]} c={ink} />
      ))}
      {range(3).map((i) => (
        <group key={i} position={[0, 0.2 + 1.12 * i, -1.3]}>
          <B p={[0, 0, 0]} d={[5.86, 0.17, 1.12]} c={clay} />
          {[-2.1, -1.07, 0.69, 1.77].map((x) => (
            <Parcel key={x} p={[x, 0.1, 0]} />
          ))}
        </group>
      ))}
      {range(6).map((i) => (
        <B key={i} p={[-2.6 + i * 0.38, 0.12, 1.18]} d={[0.3, 0.24, 1.6]} c={kraft} />
      ))}
      <Parcel p={[-2.05, 0.24, 0.86]} />
      <Parcel p={[-1.05, 0.24, 0.86]} />
      <Parcel p={[-1.5, 0.9, 0.86]} />
      <Parcel p={[-1.5, 0.24, 1.66]} />
      <B p={[1.49, 0.56, 1.18]} d={[2.35, 0.38, 1.14]} c={ink} />
      {[0.55, 2.44].map((x) => (
        <B key={x} p={[x, 0.24, 1.18]} d={[0.16, 0.49, 0.99]} c={ink} />
      ))}
      {range(10).map((i) => (
        <B
          key={i}
          p={[0.48 + i * 0.228, 0.79, 1.18]}
          d={[0.2, 1, 0.2]}
          c={paper}
          round
          a={[Math.PI / 2, 0, 0]}
        />
      ))}
      <Parcel p={[1.64, 0.89, 1.18]} />
    </>
  );
}
function Boutique() {
  return (
    <>
      <B p={[0, 1.77, -1.76]} d={[6, 3.66, 0.24]} c={paper} />
      <Sign type={6} />
      <B p={[0, 2.74, -1.05]} d={[5.8, 0.09, 0.11]} c={ink} />
      {[sea, amber, '#46719c', clay].map((color, i) => (
        <group key={i} position={[-2.01 + i * 1.34, 1.78, -1.05]}>
          <B p={[0, 0.79, 0]} d={[0.07, 0.36, 0.07]} c={ink} />
          <B p={[0, 0, 0]} d={[0.78, 1.32, 0.18]} c={color} r={0.085} />
          <B p={[0, 0.59, 0.1]} d={[0.32, 0.13, 0.05]} c={chalk} />
          {[-1, 1].map((sign) => (
            <B
              key={sign}
              p={[sign * 0.44, 0.343, 0]}
              d={[0.37, 0.56, 0.18]}
              c={color}
              a={[0, 0, sign * 0.53]}
            />
          ))}
        </group>
      ))}
      <B p={[0, 0.52, 1.14]} d={[4.86, 1, 1.32]} c={kraft} />
      <B p={[0, 1.05, 1.14]} d={[5.1, 0.14, 1.5]} />
      <Terminal p={[1.64, 1.14, 1]} />
      {range(3).map((i) => (
        <B
          key={i}
          p={[-1.3, 1.215 + i * 0.18, 1.15]}
          d={[1.29, 0.18, 0.91]}
          c={[sea, amber, glass][i]}
          r={0.08}
        />
      ))}
    </>
  );
}
function Stage({ type }: { type: number }) {
  const { gl, camera, scene } = useThree();
  useLayoutEffect(() => {
    window.pose = (n: number) => {
      Object.assign(camera, { left: -4.65, right: 4.65, top: 3.98, bottom: -3.98, zoom: 1 });
      camera.updateProjectionMatrix();
      const phi = 0.46 - 0.33 * n;
      camera.position.set(12 * Math.sin(phi), 6.45 + n * 0.85, 12 * Math.cos(phi));
      camera.lookAt(0, 1.38, 0);
      camera.updateMatrixWorld();
      gl.render(scene, camera);
      return gl.domElement.toDataURL('image/png');
    };
  }, [type, gl, camera, scene]);
  return (
    <>
      <hemisphereLight intensity={1.93} color="#fffaf5" groundColor="#f9d2b7" />
      <directionalLight
        position={[-4, 9, 5]}
        intensity={2.08}
        castShadow
        shadow-mapSize={[1536, 1536]}
        shadow-bias={-0.00025}
        shadow-normalBias={0.018}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
      <directionalLight position={[3, 4, -4]} intensity={1.3} color="#ffe4cf" />
      <B p={[0, -0.21, 0]} d={[7.07, 0.38, 5.52]} c={ink} r={0.18} />
      <B p={[0, -0.03, 0]} d={[7.1, 0.22, 5.56]} c={chalk} r={0.1} />
      {type === 6 ? (
        <Boutique />
      ) : type === 1 ? (
        <Gas />
      ) : type === 3 ? (
        <Warehouse />
      ) : (
        <Display type={type} />
      )}
    </>
  );
}
declare global {
  interface Window {
    pose?: (n: number) => string;
    stage: (type: number) => void;
  }
}
extend({
  Group: T.Group,
  Mesh: T.Mesh,
  HemisphereLight: T.HemisphereLight,
  DirectionalLight: T.DirectionalLight,
});
const canvas = document.querySelector('canvas')!;
const root = createRoot(canvas);
const cam = new T.OrthographicCamera(-4.65, 4.65, 3.98, -3.98, 0.01, 50);
root
  .configure({
    gl: { alpha: true, antialias: true, preserveDrawingBuffer: true },
    size: { width: 1260, height: 1080, top: 0, left: 0 },
    shadows: true,
    frameloop: 'never',
    camera: cam,
    dpr: 1,
  })
  .then(() => {
    window.stage = (type) => {
      delete window.pose;
      root.render(<Stage key={type} type={type} />);
    };
  });
