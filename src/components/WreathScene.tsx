import { useEffect, useRef } from 'react';

const RANDOM_SEED = 'RoFtaCD';

function hashSeed(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

const SEED = hashSeed(RANDOM_SEED);

function mulberry32(a: number): () => number {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Points = readonly (readonly [number, number])[];

const PETAL_PTS: Points = [
  [0.04, 0.18], [0.14, 0.40], [0.30, 0.58], [0.55, 0.71],
  [0.80, 0.73], [0.94, 0.56], [1.00, 0.34], [0.98, 0.18],
  [0.94, 0.09], [0.84, 0.00],
  [0.94, -0.09], [0.98, -0.18], [1.00, -0.34], [0.94, -0.56],
  [0.80, -0.73], [0.55, -0.71], [0.30, -0.58], [0.14, -0.40], [0.04, -0.18],
];
const CALYX_PTS: Points = [
  [0.00, 0.10], [0.25, 0.12], [0.55, 0.14], [0.80, 0.24], [1.00, 0.34],
  [0.86, 0.14], [0.82, 0.0],
  [0.86, -0.14], [1.00, -0.34],
  [0.80, -0.24], [0.55, -0.14], [0.25, -0.12], [0.00, -0.10],
];
const SEPAL_PTS: Points = [
  [0.00, 0.20], [0.45, 0.28], [0.85, 0.20], [1.00, 0.00],
  [0.85, -0.20], [0.45, -0.28], [0.00, -0.20],
];
const FILAMENT_PTS: Points = [
  [0.00, 0.035], [0.55, 0.026], [1.00, 0.016], [1.00, -0.016],
  [0.55, -0.026], [0.00, -0.035],
];
const ANTHER_PTS: Points = (() => {
  const out: [number, number][] = [];
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    out.push([1.0 + 0.09 * Math.cos(a), 0.09 * Math.sin(a)]);
  }
  return out;
})();

type Vec3 = { x: number; y: number; z: number };

interface PolyPart {
  kind: 'poly';
  path: Path2D;
  alpha: number;
  cosAz: number;
  sinAz: number;
  cosFan: number;
  sinFan: number;
  scale: number;
  ox: number;
  small: boolean;
  depth: number;
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}
interface DiscPart {
  kind: 'disc';
  alpha: number;
  along: number;
  radius: number;
  depth: number;
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}
type Part = PolyPart | DiscPart;

interface FlowerState {
  parts: Part[];
  elemOrder: number[];
  axisX: number;
  axisY: number;
  axisZ: number;
  sway: number;
  swayPhase: number;
  spin0: number;
  faceFrom: number;
  faceTo: number;
  faceNext: number;
  faceRng: () => number;
}

interface WreathSceneProps {
  className?: string;
}

export default function WreathScene({ className = '' }: WreathSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return undefined;
    const ctx: CanvasRenderingContext2D = ctx2d;

    let cancelled = false;
    let cleanup: (() => void) | undefined;

    const init = () => {
      if (cancelled) return;

      const VBW = 840, VBH = 600, CX = 445, CY = 300;
      const A = 340, B = 68, DZ = 150;
      const N = 64, RD = 9.5 * 0.85, PERIOD = 28 / 0.75;
      const TAU = Math.PI * 2;
      const CAM = 760;
      const BASE_YAW = 0.34, BASE_PITCH = 0.18;
      const FLOWER_OPACITY = 0.95;

      const toPath = (pts: Points): Path2D => {
        const p = new Path2D();
        p.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
        p.closePath();
        return p;
      };
      const SHAPE = {
        petal: toPath(PETAL_PTS),
        calyx: toPath(CALYX_PTS),
        sepal: toPath(SEPAL_PTS),
        filament: toPath(FILAMENT_PTS),
        anther: toPath(ANTHER_PTS),
        disc: (() => { const p = new Path2D(); p.arc(0, 0, 1, 0, Math.PI * 2); return p; })(),
      };

      const flowers: FlowerState[] = [];
      for (let i = 0; i < N; i++) {
        const rng = mulberry32(SEED ^ Math.imul(i + 1, 0x85ebca6b));
        const parts: Part[] = [];

        function addPoly(
          path: Path2D,
          alpha: number,
          az: number,
          fan: number,
          scale: number,
          ox: number,
          small = false
        ) {
          parts.push({
            kind: 'poly',
            path,
            alpha: alpha * FLOWER_OPACITY,
            cosAz: Math.cos(az),
            sinAz: Math.sin(az),
            cosFan: Math.cos(fan),
            sinFan: Math.sin(fan),
            scale,
            ox,
            small,
            depth: 0,
            a: 0, b: 0, c: 0, d: 0, e: 0, f: 0,
          });
        }
        function addCircle(alpha: number, params: { along: number; radius: number }) {
          parts.push({
            kind: 'disc',
            alpha: alpha * FLOWER_OPACITY,
            along: params.along,
            radius: params.radius,
            depth: 0,
            a: 0, b: 0, c: 0, d: 0, e: 0, f: 0,
          });
        }

        addPoly(SHAPE.calyx, 0.35, 0, Math.PI, 0.42, 0);
        addCircle(0.25, { along: 0.22, radius: 0.16 });

        for (let k = 0; k < 5; k++) {
          addPoly(
            SHAPE.sepal,
            0.38,
            ((k * 72 + 36 + (rng() - 0.5) * 10) * Math.PI) / 180,
            1.85 + (rng() - 0.5) * 0.2,
            0.34 + rng() * 0.05,
            0.1
          );
        }
        const petal0 = rng() * TAU;
        for (let k = 0; k < 5; k++) {
          addPoly(
            SHAPE.petal,
            k % 2 ? 0.55 : 0.45,
            petal0 + (k * TAU) / 5 + (rng() - 0.5) * 0.1,
            1.2 + (rng() - 0.5) * 0.1,
            0.88 + rng() * 0.08,
            0.28
          );
        }
        for (let k = 0; k < 8; k++) {
          const az = ((k * 45 + (rng() - 0.5) * 22) * Math.PI) / 180;
          const fan = 0.3 + rng() * 0.42;
          const len = 0.52 + rng() * 0.26;
          addPoly(SHAPE.filament, 0.42, az, fan, len, 0.2);
          addPoly(SHAPE.anther, 0.95, az, fan, len, 0.2);
        }
        {
          const az = rng() * TAU;
          const fan = 0.14 + rng() * 0.12;
          const len = 0.74 + rng() * 0.12;
          addPoly(SHAPE.filament, 0.42, az, fan, len, 0.2);
          addPoly(SHAPE.anther, 0.95, az, fan, len, 0.2, true);
        }

        const theta = rng() * TAU;
        const phi = 0.55 + rng() * 0.9;
        flowers.push({
          parts,
          elemOrder: parts.map((_, k) => k),
          axisX: Math.sin(phi) * Math.cos(theta) * 0.95,
          axisY: Math.cos(phi) * 0.95,
          axisZ: Math.sin(phi) * Math.sin(theta) * 0.95,
          sway: 0.04 + rng() * 0.05,
          swayPhase: rng() * TAU,
          spin0: rng() * TAU,
          faceFrom: (25 + rng() * 20) * Math.PI / 180,
          faceTo: (25 + rng() * 20) * Math.PI / 180,
          faceNext: PERIOD / 2,
          faceRng: mulberry32(SEED ^ Math.imul(i + 1, 0x51ed270b)),
        });
      }

      let ink = '#E2E2E2';
      let bg = '#121212';
      function readColors() {
        const cs = getComputedStyle(document.documentElement);
        ink = cs.getPropertyValue('--ink').trim() || ink;
        bg = cs.getPropertyValue('--bg').trim() || bg;
      }
      readColors();

      // --- Canvas sizing: map the 840x600 viewBox into the element box ---
      let cw = 0, ch = 0;
      let scalePx = 1, oxPx = 0, oyPx = 0;
      function resizeCanvas() {
        const cssW = canvas!.clientWidth || 1;
        const cssH = canvas!.clientHeight || 1;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const bw = Math.max(1, Math.round(cssW * dpr));
        const bh = Math.max(1, Math.round(cssH * dpr));
        if (canvas!.width !== bw || canvas!.height !== bh) {
          canvas!.width = bw;
          canvas!.height = bh;
        }
        cw = bw;
        ch = bh;
        scalePx = Math.min(bw / VBW, bh / VBH);
        oxPx = (bw - VBW * scalePx) / 2;
        oyPx = (bh - VBH * scalePx) / 2;
      }
      resizeCanvas();

      let sinY = 0, cosY = 1, sinP = 0, cosP = 1;
      function setView(yaw: number, pitch: number) {
        sinY = Math.sin(yaw); cosY = Math.cos(yaw);
        sinP = Math.sin(pitch); cosP = Math.cos(pitch);
      }
      function project(x: number, y: number, z: number, o: Float64Array) {
        const y1 = y * cosP - z * sinP;
        const z1 = y * sinP + z * cosP;
        const x2 = x * cosY + z1 * sinY;
        const z2 = -x * sinY + z1 * cosY;
        const s = CAM / (CAM - z2);
        o[0] = CX + x2 * s;
        o[1] = CY + y1 * s;
        o[2] = s;
        o[3] = z2;
      }

      const P0 = new Float64Array(4), P1 = new Float64Array(4), P2 = new Float64Array(4), P3 = new Float64Array(4);
      const PR = new Float64Array(4);
      const items: { i: number; z: number }[] = Array.from({ length: N }, (_, i) => ({ i, z: 0 }));

      const MIN_FACE_ANGLE = (25 * Math.PI) / 180;
      const MAX_FACE_ANGLE = (45 * Math.PI) / 180;
      const VAX: Vec3 = { x: 0, y: 0, z: 0 };
      function updateViewAxis() {
        VAX.x = -sinY;
        VAX.y = sinP * cosY;
        VAX.z = cosP * cosY;
      }
      const BU = { x: 0, y: 0, z: 0 }, BV = { x: 0, y: 0, z: 0 }, BN = { x: 0, y: 0, z: 0 };
      function rotVec(v: Vec3, kx: number, ky: number, kz: number, c: number, s: number, oc: number) {
        const d = kx * v.x + ky * v.y + kz * v.z;
        const cx = ky * v.z - kz * v.y;
        const cy = kz * v.x - kx * v.z;
        const cz = kx * v.y - ky * v.x;
        const x = v.x, y = v.y, z = v.z;
        v.x = x * c + cx * s + kx * d * oc;
        v.y = y * c + cy * s + ky * d * oc;
        v.z = z * c + cz * s + kz * d * oc;
      }

      const SPEED_AMP = 0.3;
      const SPEED_CYC = 1;
      function uAtProgress(frac: number): number {
        const w = TAU * SPEED_CYC;
        return frac - (SPEED_AMP / w) * (Math.cos(w * frac) - 1);
      }

      function render(phase: number, yaw: number, pitch: number, time: number) {
        setView(yaw, pitch);
        updateViewAxis();

        const vzx = -sinY, vzy = sinP * cosY, vzz = cosP * cosY;

        for (let i = 0; i < N; i++) {
          const ui = (phase + i / N) % 1;
          const u = uAtProgress(ui);
          const th = u * TAU;
          const c = Math.cos(th), s = Math.sin(th);
          const px = A * c, py = B * Math.sin(2 * th), pz = -DZ * s;
          const dEl = flowers[i];

          const sway = dEl.sway * Math.sin(time * 0.5 + dEl.swayPhase);
          let nx = dEl.axisX + sway;
          let ny = dEl.axisY;
          let nz = dEl.axisZ + dEl.sway * 0.6 * Math.cos(time * 0.42 + dEl.swayPhase);
          const nl = Math.hypot(nx, ny, nz);
          nx /= nl; ny /= nl; nz /= nl;

          let ux = ny, uy = -nx, uz = 0;
          const ul = Math.hypot(ux, uy) || 1;
          ux /= ul; uy /= ul;
          let vx = ny * uz - nz * uy;
          let vy = nz * ux - nx * uz;
          let vz = nx * uy - ny * ux;

          {
            if (time >= dEl.faceNext) {
              dEl.faceFrom = dEl.faceTo;
              dEl.faceTo = (25 + dEl.faceRng() * 20) * Math.PI / 180;
              dEl.faceNext = time + PERIOD / 2;
            }
            const f = Math.max(0, Math.min(1, (time - (dEl.faceNext - PERIOD / 2)) / (PERIOD / 2)));
            const ease = f * f * (3 - 2 * f);
            const faceNow = dEl.faceFrom + (dEl.faceTo - dEl.faceFrom) * ease;
            const signedDot = nx * VAX.x + ny * VAX.y + nz * VAX.z;
            const currentAngle = Math.acos(Math.max(-1, Math.min(1, signedDot)));
            const targetAngle = Math.max(MIN_FACE_ANGLE, Math.min(MAX_FACE_ANGLE, faceNow));
            let needAngle = 0;
            let dirSign = 1;
            if (currentAngle < targetAngle) {
              needAngle = targetAngle - currentAngle;
              dirSign = -1;
            } else if (currentAngle > targetAngle) {
              needAngle = currentAngle - targetAngle;
              dirSign = 1;
            }
            if (needAngle > 0) {
              let kx = ny * VAX.z - nz * VAX.y;
              let ky = nz * VAX.x - nx * VAX.z;
              let kz = nx * VAX.y - ny * VAX.x;
              let kl = Math.hypot(kx, ky, kz);
              if (kl < 1e-6) {
                kx = VAX.z; ky = 0; kz = -VAX.x;
                kl = Math.hypot(kx, ky, kz) || 1;
              }
              kx /= kl; ky /= kl; kz /= kl;
              const a = dirSign * needAngle;
              const rc = Math.cos(a), rs = Math.sin(a), oc = 1 - rc;
              BU.x = ux; BU.y = uy; BU.z = uz;
              BV.x = vx; BV.y = vy; BV.z = vz;
              BN.x = nx; BN.y = ny; BN.z = nz;
              rotVec(BU, kx, ky, kz, rc, rs, oc);
              rotVec(BV, kx, ky, kz, rc, rs, oc);
              rotVec(BN, kx, ky, kz, rc, rs, oc);
              ux = BU.x; uy = BU.y; uz = BU.z;
              vx = BV.x; vy = BV.y; vz = BV.z;
              nx = BN.x; ny = BN.y; nz = BN.z;
            }
          }

          const spin = dEl.spin0 + 0.18 * Math.sin(time * 0.23 + dEl.swayPhase);
          const cs = Math.cos(spin), ss = Math.sin(spin);
          const ux2 = ux * cs + vx * ss, uy2 = uy * cs + vy * ss, uz2 = uz * cs + vz * ss;
          const vx3 = -ux * ss + vx * cs, vy3 = -uy * ss + vy * cs, vz3 = -uz * ss + vz * cs;

          project(px, py, pz, P0);
          project(px + ux2 * RD, py + uy2 * RD, pz + uz2 * RD, P1);
          project(px + vx3 * RD, py + vy3 * RD, pz + vz3 * RD, P2);
          project(px + nx * RD, py + ny * RD, pz + nz * RD, P3);
          project(px + nx * RD * 0.9, py + ny * RD * 0.9, pz + nz * RD * 0.9, PR);

          const Ux = P1[0] - P0[0], Uy = P1[1] - P0[1];
          const Vx = P2[0] - P0[0], Vy = P2[1] - P0[1];
          const Nx = P3[0] - P0[0], Ny = P3[1] - P0[1];

          const elemOrder = dEl.elemOrder;
          const parts = dEl.parts;
          for (let pi = 0; pi < parts.length; pi++) {
            const part = parts[pi];
            if (part.kind === 'disc') {
              const r = part.radius;
              part.a = Ux * r;
              part.b = Uy * r;
              part.c = Vx * r;
              part.d = Vy * r;
              part.e = P0[0] + (PR[0] - P0[0]) * part.along;
              part.f = P0[1] + (PR[1] - P0[1]) * part.along;
              part.depth = P0[3] - 0.1;
            } else {
              const csA = part.cosAz, snA = part.sinAz;
              const rx = Ux * csA + Vx * snA;
              const ry = Uy * csA + Vy * snA;
              const tx = -Ux * snA + Vx * csA;
              const ty = -Uy * snA + Vy * csA;
              const cf = part.cosFan, sf = part.sinFan;
              const ax = (Nx * cf + rx * sf) * part.scale;
              const ay = (Ny * cf + ry * sf) * part.scale;
              const bx = tx * part.scale * (part.small ? 0.8 : 1);
              const by = ty * part.scale * (part.small ? 0.8 : 1);
              part.a = ax;
              part.b = ay;
              part.c = bx;
              part.d = by;
              part.e = part.ox ? P0[0] + Nx * part.ox : P0[0];
              part.f = part.ox ? P0[1] + Ny * part.ox : P0[1];
              const rwx = ux2 * csA + vx3 * snA;
              const rwy = uy2 * csA + vy3 * snA;
              const rwz = uz2 * csA + vz3 * snA;
              const dx = nx * cf + rwx * sf;
              const dy = ny * cf + rwy * sf;
              const dz = nz * cf + rwz * sf;
              part.depth = P0[3] + RD * (part.ox + part.scale * 0.5) * (vzx * dx + vzy * dy + vzz * dz);
            }
          }

          // Sort part indices by depth without allocating per frame.
          elemOrder.sort((a, b) => parts[a].depth - parts[b].depth);
          items[i].i = i;
          items[i].z = P0[3];
        }

        items.sort((x, y) => x.z - y.z);

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, cw, ch);

        ctx.fillStyle = ink;
        for (let k = 0; k < N; k++) {
          const dEl = flowers[items[k].i];
          const parts = dEl.parts;
          const order = dEl.elemOrder;
          for (let j = 0; j < order.length; j++) {
            const part = parts[order[j]];
            ctx.setTransform(
              scalePx * part.a, scalePx * part.b,
              scalePx * part.c, scalePx * part.d,
              oxPx + scalePx * part.e, oyPx + scalePx * part.f
            );
            ctx.globalAlpha = part.alpha;
            ctx.fill(part.kind === 'disc' ? SHAPE.disc : part.path);
          }
        }
      }

      const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
      function onPointer(e: PointerEvent) {
        pointer.tx = Math.max(-1, Math.min(1, (e.clientX / innerWidth) * 2 - 1));
        pointer.ty = Math.max(-1, Math.min(1, (e.clientY / innerHeight) * 2 - 1));
      }
      addEventListener('pointermove', onPointer, { passive: true });

      const reduce = matchMedia('(prefers-reduced-motion: reduce)');
      let raf = 0, t0 = 0;
      const START_DELAY = 1000;
      let startTimer = 0;

      function frame(t: number) {
        if (!t0) t0 = t;
        const time = (t - t0) / 1000;
        pointer.x += (pointer.tx - pointer.x) * 0.055;
        pointer.y += (pointer.ty - pointer.y) * 0.055;
        const yaw = BASE_YAW + 0.07 * Math.sin((time * TAU) / (17 / 0.75)) + pointer.x * 0.07;
        const pitch = BASE_PITCH + 0.018 * Math.sin((time * TAU) / (11 / 0.75) + 1.1) + pointer.y * 0.025;
        render(time / PERIOD, yaw, pitch, time);
        raf = requestAnimationFrame(frame);
      }

      function start() {
        if (raf) cancelAnimationFrame(raf);
        clearTimeout(startTimer);
        startTimer = 0;
        raf = 0; t0 = 0;
        if (reduce.matches) {
          render(0.62, BASE_YAW + 0.05, BASE_PITCH, 0);
          return;
        }
        startTimer = window.setTimeout(() => {
          startTimer = 0;
          if (!raf) raf = requestAnimationFrame(frame);
        }, START_DELAY);
      }

      const ro = new ResizeObserver(() => {
        resizeCanvas();
        if (reduce.matches) render(0.62, BASE_YAW + 0.05, BASE_PITCH, 0);
      });
      ro.observe(canvas);

      const themeObs = new MutationObserver(() => {
        readColors();
        if (reduce.matches) render(0.62, BASE_YAW + 0.05, BASE_PITCH, 0);
      });
      themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

      const io = new IntersectionObserver(
        (entries) => {
          const visible = entries[0].isIntersecting;
          if (!visible) {
            cancelAnimationFrame(raf);
            clearTimeout(startTimer);
            raf = 0;
            startTimer = 0;
            return;
          }
          if (!raf && !startTimer) {
            if (reduce.matches) {
              render(0.62, BASE_YAW + 0.05, BASE_PITCH, 0);
            } else {
              start();
            }
          }
        },
        { threshold: 0.02 }
      );
      io.observe(canvas);

      start();
      reduce.addEventListener('change', start);

      cleanup = () => {
        if (raf) cancelAnimationFrame(raf);
        clearTimeout(startTimer);
        io.disconnect();
        ro.disconnect();
        themeObs.disconnect();
        removeEventListener('pointermove', onPointer);
        reduce.removeEventListener('change', start);
      };
    };

    const w = window as typeof window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleHandle = 0;
    let timeoutHandle = 0;
    if (typeof w.requestIdleCallback === 'function') {
      idleHandle = w.requestIdleCallback(init, { timeout: 1200 });
    } else {
      timeoutHandle = window.setTimeout(init, 200);
    }

    return () => {
      cancelled = true;
      if (idleHandle && typeof w.cancelIdleCallback === 'function') w.cancelIdleCallback(idleHandle);
      if (timeoutHandle) window.clearTimeout(timeoutHandle);
      cleanup?.();
    };
  }, []);

  return (
    <canvas
      id="stage"
      ref={canvasRef}
      className={className}
      width={840}
      height={600}
      role="img"
      aria-label="64 朵朝向各异的黑白灰山樱花沿三维横向八字轨迹运行的花环"
    />
  );
}
