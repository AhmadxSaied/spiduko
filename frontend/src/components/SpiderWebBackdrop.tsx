import React, { useEffect, useId, useMemo, useRef } from 'react';

interface SpiderEmblemProps {
  statusTone: 'slate' | 'sky' | 'emerald' | 'rose';
  is2099: boolean;
}

export const SpiderEmblem: React.FC<SpiderEmblemProps> = ({
  statusTone,
  is2099,
}) => {
  const stateClass =
    statusTone === 'rose'
      ? 'spider-emblem--alert'
      : statusTone === 'emerald'
        ? 'spider-emblem--solved'
        : '';

  return (
    <span
      key={statusTone}
      aria-hidden="true"
      className={`spider-emblem shrink-0 ${stateClass}`}
    >
      {is2099 ? (
        /* Angular Spider-Man 2099 crest silhouette */
        <svg viewBox="0 0 32 32" className="w-5 h-5" fill="currentColor">
          <path d="M16 5l3 4-3 3-3-3 3-4zm0 8l4 5-4 9-4-9 4-5z" />
          <path
            d="M12 11L6 6M20 11l6-5M11 14L4 12M21 14l7-2M11 17L5 21M21 17l6 4M12 20L7 27M20 20l5 7"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      ) : (
        /* Sharp Miles Morales graffiti-angle spider silhouette */
        <svg viewBox="0 0 32 32" className="w-5 h-5" fill="currentColor">
          <circle cx="16" cy="9.5" r="2.6" />
          <path d="M16 12.5c2.6 0 4.2 2.4 4.2 5.4 0 3.2-1.8 6.8-4.2 8.1-2.4-1.3-4.2-4.9-4.2-8.1 0-3 1.6-5.4 4.2-5.4z" />
          <path
            d="M12.5 13L6 8l-1 4M19.5 13L26 8l1 4M12 16L4 15M20 16l8-1M12 19L5 23M20 19l7 4M13 22L8 28M19 22l5 6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      )}
    </span>
  );
};

// Organic orb-weaver radial angles (degrees) and progressive ring spacing
const SPOKE_ANGLES = [2, 13.5, 26, 39, 52.5, 65.5, 78, 88.5];
const RING_RADII = [24, 48, 76, 110, 150, 196, 246, 298];
const SPOKE_JITTER = [1.0, 0.96, 1.03, 0.98, 1.04, 0.97, 1.02, 0.99];
const SPOKE_RADS = SPOKE_ANGLES.map((deg) => (deg * Math.PI) / 180);

interface Point2D {
  x: number;
  y: number;
}

function webPoint(spokeIdx: number, ringIdx: number): Point2D {
  const r = RING_RADII[ringIdx] * SPOKE_JITTER[spokeIdx];
  const a = SPOKE_RADS[spokeIdx];
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}

function ringControlPoint(ringIdx: number, sA: number, sB: number): Point2D {
  const a1 = SPOKE_RADS[sA];
  const a2 = SPOKE_RADS[sB];
  const r1 = RING_RADII[ringIdx] * SPOKE_JITTER[sA];
  const r2 = RING_RADII[ringIdx] * SPOKE_JITTER[sB];
  const sagFactor = ringIdx < 2 ? 0.88 : 0.83;
  const midA = (a1 + a2) / 2;
  const midR = ((r1 + r2) / 2) * sagFactor;
  return { x: Math.cos(midA) * midR, y: Math.sin(midA) * midR };
}

type PatrolEdge =
  | { kind: 'ring'; ringIdx: number; fromSpoke: number; toSpoke: number; durationMs: number; pauseMs: number }
  | { kind: 'spoke'; spokeIdx: number; fromRing: number; toRing: number; durationMs: number; pauseMs: number };

// Closed patrol strictly along actual silk strands & spokes in the top-left corner web
const PATROL_EDGES: PatrolEdge[] = [
  { kind: 'ring', ringIdx: 3, fromSpoke: 1, toSpoke: 2, durationMs: 680, pauseMs: 1400 },
  { kind: 'ring', ringIdx: 3, fromSpoke: 2, toSpoke: 3, durationMs: 620, pauseMs: 320 },
  { kind: 'ring', ringIdx: 3, fromSpoke: 3, toSpoke: 4, durationMs: 660, pauseMs: 1800 },
  { kind: 'spoke', spokeIdx: 4, fromRing: 3, toRing: 4, durationMs: 740, pauseMs: 420 },
  { kind: 'spoke', spokeIdx: 4, fromRing: 4, toRing: 5, durationMs: 780, pauseMs: 1600 },
  { kind: 'ring', ringIdx: 5, fromSpoke: 4, toSpoke: 3, durationMs: 820, pauseMs: 380 },
  { kind: 'ring', ringIdx: 5, fromSpoke: 3, toSpoke: 2, durationMs: 800, pauseMs: 1500 },
  { kind: 'ring', ringIdx: 5, fromSpoke: 2, toSpoke: 1, durationMs: 760, pauseMs: 900 },
  { kind: 'spoke', spokeIdx: 1, fromRing: 5, toRing: 4, durationMs: 740, pauseMs: 360 },
  { kind: 'spoke', spokeIdx: 1, fromRing: 4, toRing: 3, durationMs: 700, pauseMs: 1900 },
];

function evalEdge(edge: PatrolEdge, t: number): { x: number; y: number; headingDeg: number } {
  if (edge.kind === 'ring') {
    const p0 = webPoint(edge.fromSpoke, edge.ringIdx);
    const p2 = webPoint(edge.toSpoke, edge.ringIdx);
    const sLow = Math.min(edge.fromSpoke, edge.toSpoke);
    const sHigh = Math.max(edge.fromSpoke, edge.toSpoke);
    const p1 = ringControlPoint(edge.ringIdx, sLow, sHigh);
    const u = 1 - t;
    const x = u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x;
    const y = u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y;
    const dx = 2 * u * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
    const dy = 2 * u * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
    return { x, y, headingDeg: (Math.atan2(dy, dx) * 180) / Math.PI + 90 };
  }

  const p0 = webPoint(edge.spokeIdx, edge.fromRing);
  const p2 = webPoint(edge.spokeIdx, edge.toRing);
  const x = p0.x + (p2.x - p0.x) * t;
  const y = p0.y + (p2.y - p0.y) * t;
  const dx = p2.x - p0.x;
  const dy = p2.y - p0.y;
  return { x, y, headingDeg: (Math.atan2(dy, dx) * 180) / Math.PI + 90 };
}

function shortestAngleDiff(fromDeg: number, toDeg: number): number {
  let diff = ((toDeg - fromDeg + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return diff;
}

interface LegRig {
  hx: number;
  hy: number;
  kx: number;
  ky: number;
  fx: number;
  fy: number;
  side: -1 | 1;
  group: 0 | 1; // Alternating tetrapod gait: (L1,R2,L3,R4) vs (R1,L2,R3,L4)
  strideY: number;
  strideX: number;
}

const SPIDER_LEGS: LegRig[] = [
  // Pair 1 (Front reaching legs)
  { hx: -2.2, hy: -5.8, kx: -8.5, ky: -12.5, fx: -12.5, fy: -9.5, side: -1, group: 0, strideY: 4.8, strideX: 1.4 },
  { hx: 2.2, hy: -5.8, kx: 8.5, ky: -12.5, fx: 12.5, fy: -9.5, side: 1, group: 1, strideY: 4.8, strideX: -1.4 },
  // Pair 2 (Mid-front)
  { hx: -2.8, hy: -3.5, kx: -10.8, ky: -6.2, fx: -15.2, fy: -1.5, side: -1, group: 1, strideY: 4.4, strideX: 1.1 },
  { hx: 2.8, hy: -3.5, kx: 10.8, ky: -6.2, fx: 15.2, fy: -1.5, side: 1, group: 0, strideY: 4.4, strideX: -1.1 },
  // Pair 3 (Mid-back)
  { hx: -2.8, hy: -0.8, kx: -10.6, ky: 2.2, fx: -14.2, fy: 8.2, side: -1, group: 0, strideY: 4.2, strideX: 1.0 },
  { hx: 2.8, hy: -0.8, kx: 10.6, ky: 2.2, fx: 14.2, fy: 8.2, side: 1, group: 1, strideY: 4.2, strideX: -1.0 },
  // Pair 4 (Rear pushing legs)
  { hx: -2.0, hy: 2.0, kx: -7.8, ky: 9.2, fx: -10.2, fy: 16.5, side: -1, group: 1, strideY: 4.6, strideX: 1.2 },
  { hx: 2.0, hy: 2.0, kx: 7.8, ky: 9.2, fx: 10.2, fy: 16.5, side: 1, group: 0, strideY: 4.6, strideX: -1.2 },
];

function legPathAt(leg: LegRig, phase: number, amp: number): string {
  const s = Math.sin(phase + leg.group * Math.PI) * amp;
  const lift = Math.max(0, Math.cos(phase + leg.group * Math.PI)) * amp;
  const kx = leg.kx + s * leg.strideX * 0.55 + leg.side * lift * 1.4;
  const ky = leg.ky + s * leg.strideY * 0.58;
  const fx = leg.fx + s * leg.strideX;
  const fy = leg.fy + s * leg.strideY;
  return `M${leg.hx} ${leg.hy}L${kx.toFixed(1)} ${ky.toFixed(1)}L${fx.toFixed(1)} ${fy.toFixed(1)}`;
}

function buildRealisticWebPaths() {
  const spokes: string[] = SPOKE_RADS.map((rad, i) => {
    const len = 315 * SPOKE_JITTER[i];
    const x = (Math.cos(rad) * len).toFixed(1);
    const y = (Math.sin(rad) * len).toFixed(1);
    return `M0 0L${x} ${y}`;
  });

  const rings: { d: string; width: number }[] = RING_RADII.map((_, rIdx) => {
    const segments: string[] = [];

    for (let i = 0; i < SPOKE_RADS.length - 1; i++) {
      const p0 = webPoint(i, rIdx);
      const p2 = webPoint(i + 1, rIdx);
      const p1 = ringControlPoint(rIdx, i, i + 1);

      if (i === 0) {
        segments.push(`M${p0.x.toFixed(1)} ${p0.y.toFixed(1)}`);
      }
      segments.push(
        `Q${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
      );
    }

    return {
      d: segments.join(' '),
      width: rIdx === 0 ? 0.9 : rIdx < 4 ? 1.1 : 1.25,
    };
  });

  const nodes: { cx: number; cy: number; r: number }[] = [];
  for (let rIdx = 2; rIdx <= 5; rIdx += 1) {
    for (let sIdx = 1; sIdx < SPOKE_RADS.length - 1; sIdx += 2) {
      const idx = (sIdx + rIdx) % (SPOKE_RADS.length - 1);
      if (idx === 0) continue;
      const pt = webPoint(idx, rIdx);
      nodes.push({
        cx: Number(pt.x.toFixed(1)),
        cy: Number(pt.y.toFixed(1)),
        r: rIdx < 4 ? 1.25 : 1.5,
      });
    }
  }

  return { spokes, rings, nodes };
}

interface CornerWebSvgProps {
  className: string;
  gradId: string;
  withSpider?: boolean;
}

const CornerWebSvg: React.FC<CornerWebSvgProps> = ({
  className,
  gradId,
  withSpider = false,
}) => {
  const { spokes, rings, nodes } = useMemo(buildRealisticWebPaths, []);
  const spiderGroupRef = useRef<SVGGElement | null>(null);
  const legRefs = useRef<(SVGPathElement | null)[]>([]);

  const initialPose = useMemo(() => evalEdge(PATROL_EDGES[0], 0), []);

  useEffect(() => {
    if (!withSpider) return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) return;

    const TURN_MS = 260;
    let rafId = 0;
    let lastTs = performance.now();
    let edgeIdx = 0;
    let stage: 'pause' | 'turn' | 'walk' = 'pause';
    let stageElapsed = 0;
    let gaitPhase = 0;

    let currentHeading = evalEdge(PATROL_EDGES[0], 0).headingDeg;
    let turnStartHeading = currentHeading;
    let turnTargetHeading = currentHeading;

    const applyPose = (x: number, y: number, headingDeg: number, amp: number) => {
      if (spiderGroupRef.current) {
        const sway = amp > 0 ? Math.sin(gaitPhase) * 2.2 * amp : 0;
        spiderGroupRef.current.setAttribute(
          'transform',
          `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(headingDeg + sway).toFixed(1)})`
        );
      }
      for (let i = 0; i < SPIDER_LEGS.length; i++) {
        const pathEl = legRefs.current[i];
        if (pathEl) {
          pathEl.setAttribute('d', legPathAt(SPIDER_LEGS[i], gaitPhase, amp));
        }
      }
    };

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (document.hidden) {
        lastTs = now;
        return;
      }

      const dt = Math.min(48, now - lastTs);
      lastTs = now;
      stageElapsed += dt;

      const edge = PATROL_EDGES[edgeIdx];

      if (stage === 'pause') {
        const start = evalEdge(edge, 0);
        applyPose(start.x, start.y, currentHeading, 0);
        if (stageElapsed >= edge.pauseMs) {
          stageElapsed = 0;
          turnStartHeading = currentHeading;
          turnTargetHeading = start.headingDeg;
          stage = 'turn';
        }
        return;
      }

      if (stage === 'turn') {
        const p = Math.min(1, stageElapsed / TURN_MS);
        const eased = 1 - Math.pow(1 - p, 3);
        const delta = shortestAngleDiff(turnStartHeading, turnTargetHeading);
        currentHeading = turnStartHeading + delta * eased;
        const start = evalEdge(edge, 0);
        gaitPhase += dt * 0.035;
        applyPose(start.x, start.y, currentHeading, Math.sin(p * Math.PI) * 0.45);
        if (p >= 1) {
          currentHeading = turnTargetHeading;
          stageElapsed = 0;
          stage = 'walk';
        }
        return;
      }

      // Walk along the exact web strand with rapid alternating 8-leg tetrapod gait
      const rawT = Math.min(1, stageElapsed / edge.durationMs);
      const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
      const pose = evalEdge(edge, t);
      currentHeading = pose.headingDeg;

      // Speed envelope ramps legs smoothly up & down at strand ends
      const speedEnv = Math.sin(rawT * Math.PI);
      gaitPhase += dt * (0.042 + 0.028 * speedEnv);
      applyPose(pose.x, pose.y, currentHeading, 0.3 + 0.7 * speedEnv);

      if (rawT >= 1) {
        stageElapsed = 0;
        edgeIdx = (edgeIdx + 1) % PATROL_EDGES.length;
        stage = 'pause';
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [withSpider]);

  return (
    <svg viewBox="0 0 320 320" className={className} fill="none">
      <defs>
        <radialGradient
          id={gradId}
          cx="0"
          cy="0"
          r="315"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
          <stop offset="55%" stopColor="currentColor" stopOpacity="0.82" />
          <stop offset="84%" stopColor="currentColor" stopOpacity="0.32" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Primary radial anchor spokes */}
      {spokes.map((d, i) => (
        <path
          key={`s-${i}`}
          d={d}
          stroke={`url(#${gradId})`}
          strokeWidth={i === 0 || i === spokes.length - 1 ? 1.85 : 1.45}
          strokeLinecap="round"
        />
      ))}

      {/* Scalloped inward-tension silk rings */}
      {rings.map((ring, i) => (
        <path
          key={`r-${i}`}
          d={ring.d}
          stroke={`url(#${gradId})`}
          strokeWidth={ring.width}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}

      {/* Subtle silk junction nodes */}
      {nodes.map((n, i) => (
        <circle
          key={`n-${i}`}
          cx={n.cx}
          cy={n.cy}
          r={n.r}
          fill={`url(#${gradId})`}
        />
      ))}

      {/* Articulated 8-leg spider walking directly on the web strands */}
      {withSpider && (
        <g
          ref={spiderGroupRef}
          className="web-spider-perch"
          transform={`translate(${initialPose.x.toFixed(1)} ${initialPose.y.toFixed(1)}) rotate(${initialPose.headingDeg.toFixed(1)})`}
        >
          {/* Pedipalps */}
          <path
            d="M-1.5 -8.5L-3 -11.5M1.5 -8.5L3 -11.5"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          {/* Cephalothorax + tapered abdomen */}
          <ellipse cx="0" cy="-5.2" rx="3.1" ry="3.8" fill="currentColor" />
          <ellipse cx="0" cy="3.5" rx="4.5" ry="6.4" fill="currentColor" />
          {/* 8 individually articulated 2-segment legs */}
          {SPIDER_LEGS.map((leg, i) => (
            <path
              key={`leg-${i}`}
              ref={(el) => {
                legRefs.current[i] = el;
              }}
              d={legPathAt(leg, 0, 0)}
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))}
        </g>
      )}
    </svg>
  );
};

export const SpiderWebBackdrop: React.FC = () => {
  const baseId = useId();

  return (
    <div aria-hidden="true" className="web-backdrop">
      <CornerWebSvg
        className="web-corner web-corner--tl"
        gradId={`${baseId}-tl`}
        withSpider
      />
      <CornerWebSvg
        className="web-corner web-corner--br"
        gradId={`${baseId}-br`}
      />
    </div>
  );
};
