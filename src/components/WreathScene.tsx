import { useEffect, useRef } from 'react';

const NS = 'http://www.w3.org/2000/svg';

function mulberry32(a: number): () => number {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pts = (arr: [number, number][]): string =>
  arr.map((p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`).join(' ');

export const PETAL_PTS = pts([
  [0.04, 0.18], [0.14, 0.40], [0.30, 0.58], [0.55, 0.71],
  [0.80, 0.73], [0.94, 0.56], [1.00, 0.34], [0.98, 0.18],
  [0.94, 0.09], [0.84, 0.00],
  [0.94, -0.09], [0.98, -0.18], [1.00, -0.34], [0.94, -0.56],
  [0.80, -0.73], [0.55, -0.71], [0.30, -0.58], [0.14, -0.40], [0.04, -0.18],
]);
const CALYX_PTS = pts([
  [0.00, 0.10], [0.25, 0.12], [0.55, 0.14], [0.80, 0.24], [1.00, 0.34],
  [0.86, 0.14], [0.82, 0.0],
  [0.86, -0.14], [1.00, -0.34],
  [0.80, -0.24], [0.55, -0.14], [0.25, -0.12], [0.00, -0.10],
]);
const SEPAL_PTS = pts([
  [0.00, 0.20], [0.45, 0.28], [0.85, 0.20], [1.00, 0.00],
  [0.85, -0.20], [0.45, -0.28], [0.00, -0.20],
]);
const FILAMENT_PTS = pts([
  [0.00, 0.035], [0.55, 0.026], [1.00, 0.016], [1.00, -0.016],
  [0.55, -0.026], [0.00, -0.035],
]);
const ANTHER_PTS = (() => {
  const out: [number, number][] = [];
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    out.push([1.0 + 0.09 * Math.cos(a), 0.09 * Math.sin(a)]);
  }
  return pts(out);
})();

type Vec3 = { x: number; y: number; z: number };

interface DirPart {
  el: SVGElement;
  kind: 'dir';
  az: number;
  fan: number;
  scale: number;
  ox: number;
  small?: boolean;
}
interface DiscPart {
  el: SVGElement;
  kind: 'disc';
  along: number;
  radius: number;
}
type Part = DirPart | DiscPart;

interface FlowerState {
  el: SVGGElement;
  parts: Part[];
  pOrder: Element[];
  axisX: number;
  axisY: number;
  axisZ: number;
  sway: number;
  swayPhase: number;
  spin0: number;
}

interface WreathSceneProps {
  className?: string;
}

export default function WreathScene({ className = '' }: WreathSceneProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return undefined;

    const VBW = 840, VBH = 600, CX = 445, CY = 300;
    const A = 340, B = 68, DZ = 150;
    const N = 64, RD = 9.5 * 0.85, PERIOD = 28 / 0.75;
    const TAU = Math.PI * 2;
    const CAM = 760;
    const BASE_YAW = 0.34, BASE_PITCH = 0.18;
    const FLOWER_OPACITY = 0.95;

    svg.innerHTML = `<rect width="${VBW}" height="${VBH}" fill="#000"/><g class="flowers"></g>`;
    const flowersLayer = svg.querySelector('.flowers') as SVGGElement;

    const flowers: FlowerState[] = [];
    for (let i = 0; i < N; i++) {
      const rng = mulberry32(0x9e3779b9 ^ Math.imul(i + 1, 0x85ebca6b));
      const g = document.createElementNS(NS, 'g') as SVGGElement;
      g.setAttribute('class', 'flower');
      const parts: Part[] = [];

      function addPoly(
        cls: string,
        points: string,
        params: Omit<DirPart, 'el' | 'kind'>
      ): SVGElement {
        const el = document.createElementNS(NS, 'polygon') as SVGPolygonElement;
        el.setAttribute('class', cls);
        el.setAttribute('points', points);
        g.appendChild(el);
        parts.push({ el, kind: 'dir', ...params });
        return el;
      }
      function addCircle(cls: string, params: Omit<DiscPart, 'el' | 'kind'>): SVGElement {
        const el = document.createElementNS(NS, 'circle') as SVGCircleElement;
        el.setAttribute('class', cls);
        el.setAttribute('r', '1');
        g.appendChild(el);
        parts.push({ el, kind: 'disc', ...params });
        return el;
      }

      addPoly('calyx', CALYX_PTS, { az: 0, fan: Math.PI, scale: 0.42, ox: 0 });
      addCircle('disc', { along: 0.22, radius: 0.16 });

      for (let k = 0; k < 5; k++) {
        addPoly('sepal', SEPAL_PTS, {
          az: ((k * 72 + 36 + (rng() - 0.5) * 10) * Math.PI) / 180,
          fan: 1.85 + (rng() - 0.5) * 0.2,
          scale: 0.34 + rng() * 0.05,
          ox: 0.1,
        });
      }
      const petal0 = rng() * TAU;
      for (let k = 0; k < 5; k++) {
        addPoly(k % 2 ? 'petal hi' : 'petal', PETAL_PTS, {
          az: petal0 + (k * TAU) / 5 + (rng() - 0.5) * 0.1,
          fan: 1.2 + (rng() - 0.5) * 0.1,
          scale: 0.88 + rng() * 0.08,
          ox: 0.28,
        });
      }
      for (let k = 0; k < 8; k++) {
        const az = ((k * 45 + (rng() - 0.5) * 22) * Math.PI) / 180;
        const fan = 0.3 + rng() * 0.42;
        const len = 0.52 + rng() * 0.26;
        addPoly('filament', FILAMENT_PTS, { az, fan, scale: len, ox: 0.2 });
        addPoly('anther', ANTHER_PTS, { az, fan, scale: len, ox: 0.2 });
      }
      {
        const az = rng() * TAU;
        const fan = 0.14 + rng() * 0.12;
        const len = 0.74 + rng() * 0.12;
        addPoly('filament', FILAMENT_PTS, { az, fan, scale: len, ox: 0.2 });
        addPoly('anther', ANTHER_PTS, { az, fan, scale: len, ox: 0.2, small: true });
      }

      g.setAttribute('opacity', '0');
      flowersLayer.appendChild(g);
      flowers.push({
        el: g,
        parts,
        pOrder: [],
        axisX: (rng() - 0.5) * 0.45,
        axisY: 0.78 + rng() * 0.2,
        axisZ: 0.55 + rng() * 0.2,
        sway: 0.04 + rng() * 0.05,
        swayPhase: rng() * TAU,
        spin0: rng() * TAU,
      });
    }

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
    let order: number[] = [];

    const MIN_FACE_ANGLE = (30 * Math.PI) / 180;
    const MAX_FACE_ANGLE = (60 * Math.PI) / 180;
    const VAX: Vec3 = { x: 0, y: 0, z: 0 };
    function updateViewAxis() {
      VAX.x = -sinY;
      VAX.y = sinP * cosY;
      VAX.z = cosP * cosY;
    }
    function rotateBasis(Bs: { u: Vec3; v: Vec3; n: Vec3 }, kx: number, ky: number, kz: number, a: number) {
      const c = Math.cos(a), s = Math.sin(a);
      const apply = (v: Vec3) => {
        const d = kx * v.x + ky * v.y + kz * v.z;
        const cx = ky * v.z - kz * v.y;
        const cy = kz * v.x - kx * v.z;
        const cz = kx * v.y - ky * v.x;
        v.x = v.x * c + cx * s + kx * d * (1 - c);
        v.y = v.y * c + cy * s + ky * d * (1 - c);
        v.z = v.z * c + cz * s + kz * d * (1 - c);
      };
      apply(Bs.u); apply(Bs.v); apply(Bs.n);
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

      const items: { i: number; z: number }[] = [];
      for (let i = 0; i < N; i++) {
        const ui = (((phase + i / N) % 1) + 1) % 1;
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
          const signedDot = nx * VAX.x + ny * VAX.y + nz * VAX.z;
          const currentAngle = Math.acos(Math.max(-1, Math.min(1, signedDot)));
          let needAngle = 0;
          let dirSign = 1;
          if (currentAngle < MIN_FACE_ANGLE) {
            needAngle = MIN_FACE_ANGLE - currentAngle + 0.02;
            dirSign = -1;
          } else if (currentAngle > MAX_FACE_ANGLE) {
            needAngle = currentAngle - MAX_FACE_ANGLE + 0.02;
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
            const Bs = { u: { x: ux, y: uy, z: uz }, v: { x: vx, y: vy, z: vz }, n: { x: nx, y: ny, z: nz } };
            rotateBasis(Bs, kx, ky, kz, dirSign * needAngle);
            ux = Bs.u.x; uy = Bs.u.y; uz = Bs.u.z;
            vx = Bs.v.x; vy = Bs.v.y; vz = Bs.v.z;
            nx = Bs.n.x; ny = Bs.n.y; nz = Bs.n.z;
          }
        }

        const cs = Math.cos(dEl.spin0), ss = Math.sin(dEl.spin0);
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

        dEl.el.setAttribute('opacity', String(FLOWER_OPACITY));

        const vzx = -sinY, vzy = sinP * cosY, vzz = cosP * cosY;
        const elemItems: { el: SVGElement; depth: number }[] = [];
        for (const part of dEl.parts) {
          if (part.kind === 'disc') {
            const r = part.radius;
            const ox = P0[0] + (PR[0] - P0[0]) * part.along;
            const oy = P0[1] + (PR[1] - P0[1]) * part.along;
            part.el.setAttribute(
              'transform',
              `matrix(${(Ux * r).toFixed(2)} ${(Uy * r).toFixed(2)} ${(Vx * r).toFixed(2)} ${(Vy * r).toFixed(2)} ${ox.toFixed(1)} ${oy.toFixed(1)})`
            );
            elemItems.push({ el: part.el, depth: P0[3] - 0.1 });
          } else {
            const csA = Math.cos(part.az), snA = Math.sin(part.az);
            const rx = Ux * csA + Vx * snA;
            const ry = Uy * csA + Vy * snA;
            const tx = -Ux * snA + Vx * csA;
            const ty = -Uy * snA + Vy * csA;
            const cf = Math.cos(part.fan), sf = Math.sin(part.fan);
            const ax = (Nx * cf + rx * sf) * part.scale;
            const ay = (Ny * cf + ry * sf) * part.scale;
            const bx = tx * part.scale * (part.small ? 0.8 : 1);
            const by = ty * part.scale * (part.small ? 0.8 : 1);
            const ox = part.ox ? P0[0] + Nx * part.ox : P0[0];
            const oy = part.ox ? P0[1] + Ny * part.ox : P0[1];
            part.el.setAttribute(
              'transform',
              `matrix(${ax.toFixed(2)} ${ay.toFixed(2)} ${bx.toFixed(2)} ${by.toFixed(2)} ${ox.toFixed(1)} ${oy.toFixed(1)})`
            );
            const rwx = ux2 * csA + vx3 * snA;
            const rwy = uy2 * csA + vy3 * snA;
            const rwz = uz2 * csA + vz3 * snA;
            const dx = nx * cf + rwx * sf;
            const dy = ny * cf + rwy * sf;
            const dz = nz * cf + rwz * sf;
            const depth = P0[3] + RD * (part.ox + part.scale * 0.5) * (vzx * dx + vzy * dy + vzz * dz);
            elemItems.push({ el: part.el, depth });
          }
        }

        elemItems.sort((x, y) => x.depth - y.depth);
        let pChanged = dEl.pOrder.length !== elemItems.length;
        if (!pChanged) {
          for (let k = 0; k < elemItems.length; k++) {
            if (dEl.pOrder[k] !== elemItems[k].el) { pChanged = true; break; }
          }
        }
        if (pChanged) {
          dEl.pOrder = elemItems.map((o) => o.el);
          const ordered = document.createDocumentFragment();
          for (const o of elemItems) ordered.appendChild(o.el);
          dEl.el.appendChild(ordered);
        }
        items.push({ i, z: P0[3] });
      }

      items.sort((x, y) => x.z - y.z);
      let changed = order.length !== N;
      if (!changed) {
        for (let k = 0; k < N; k++) if (order[k] !== items[k].i) { changed = true; break; }
      }
      if (changed) {
        order = items.map((o) => o.i);
        const frag = document.createDocumentFragment();
        for (const o of items) frag.appendChild(flowers[o.i].el);
        flowersLayer.appendChild(frag);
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
      raf = 0; t0 = 0;
      if (reduce.matches) {
        render(0.62, BASE_YAW + 0.05, BASE_PITCH, 0);
        return;
      }
      raf = requestAnimationFrame(frame);
    }

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries[0].isIntersecting;
        if (!visible) {
          if (raf) { cancelAnimationFrame(raf); raf = 0; }
        } else if (!raf && !reduce.matches) {
          if (!t0) t0 = performance.now();
          raf = requestAnimationFrame(frame);
        }
      },
      { threshold: 0.02 }
    );
    io.observe(svg);

    start();
    reduce.addEventListener('change', start);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      removeEventListener('pointermove', onPointer);
      reduce.removeEventListener('change', start);
    };
  }, []);

  return (
    <svg
      id="stage"
      ref={svgRef}
      className={className}
      viewBox="0 0 840 600"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="64 朵朝向各异的黑白灰山樱花沿三维横向八字轨迹运行的花环"
    />
  );
}
