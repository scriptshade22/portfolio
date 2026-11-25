'use client';

import { useEffect, useRef, type PointerEvent } from 'react';
import { useInView, useReducedMotion } from 'motion/react';
import {
  Braces, BrainCircuit, Cloud, FileJson2, KeyRound, Layers3, Network,
  Radio, Server, ShieldCheck, Sparkles, Terminal, Workflow,
} from 'lucide-react';
import {
  SiCloudflare, SiCss, SiFastapi, SiFramer, SiGit, SiGithub,
  SiGithubactions, SiHtml5, SiJavascript, SiLinux, SiMongodb,
  SiNextdotjs, SiNginx, SiPython, SiReact, SiTailwindcss,
  SiTypescript, SiVercel,
} from '@icons-pack/react-simple-icons';

type Body = {
  el: HTMLSpanElement;
  w: number;
  h: number;
  baseScale: number;
  scale: number;
  mass: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  active: boolean;
  sleeping: boolean;
  spawn: number;
  restFrames: number;
  firstStablePosition: { x: number; y: number; angle: number; scale: number } | null;
  wakeCount: number;
};
type Bounds = { halfX: number; halfY: number };

const groups = [
  {
    title: 'Frontend',
    note: 'Interfaces that feel clear and considered.',
    items: [
      ['React', SiReact], ['Next.js', SiNextdotjs], ['TypeScript', SiTypescript],
      ['JavaScript', SiJavascript], ['Tailwind CSS', SiTailwindcss], ['HTML5', SiHtml5],
      ['CSS3', SiCss], ['Responsive UI', Braces], ['Framer Motion', SiFramer],
      ['Progressive Web Apps (PWA)', Layers3], ['Accessibility', ShieldCheck],
      ['Frontend Testing', ShieldCheck],
    ],
  },
  {
    title: 'Backend',
    note: 'Reliable services and thoughtful APIs.',
    items: [
      ['Python', SiPython], ['FastAPI', SiFastapi], ['REST APIs', Network],
      ['MongoDB', SiMongodb], ['Authentication', KeyRound], ['SSE / Streaming', Radio],
      ['Validation', ShieldCheck], ['JSON', FileJson2],
      ['JWT Authentication', KeyRound], ['Session Management', Radio],
    ],
  },
  {
    title: 'AI / ML',
    note: 'Product behavior shaped through iteration.',
    items: [
      ['LiteLLM', BrainCircuit], ['RAG', Layers3], ['Prompt design', Sparkles],
      ['Prompt evaluation', ShieldCheck], ['Conversational memory', BrainCircuit],
      ['LLM orchestration', Workflow], ['Semantic search', Network],
      ['Embeddings', Braces], ['Reflection systems', Sparkles], ['Behavior testing', ShieldCheck],
    ],
  },
  {
    title: 'Cloud / DevOps',
    note: 'The systems that keep products dependable.',
    items: [
      ['Oracle Cloud', Cloud], ['ARM64 Linux', SiLinux], ['GitHub Actions', SiGithubactions],
      ['CI / CD', Workflow], ['Versioned releases', Layers3], ['Vercel', SiVercel],
      ['Cloudflare', SiCloudflare], ['Nginx', SiNginx], ['systemd', Server],
      ['TLS / HTTPS', ShieldCheck], ['Deploy keys', KeyRound], ['Health checks', ShieldCheck],
      ['Rollback planning', Workflow], ['WSL Ubuntu', Terminal], ['PowerShell', Terminal],
      ['macOS Terminal', Terminal], ['Git', SiGit], ['GitHub', SiGithub],
    ],
  },
] as const;
type SkillGroup = (typeof groups)[number];

const FIXED_STEP = 1 / 120;
const GRAVITY = 1550;
const SPAWN_INTERVAL = 0.082;
const MAX_SIMULATION_SECONDS = 7.5;
const CONTACT_PASSES = 6;
const WORLD_GUTTER = 12;
const POSITION_SLOP = 0.55;
const POSITION_CORRECTION = 0.62;
const RESTITUTION = 0.18;
const BOUNCE_SPEED = 58;
const SPIN_IMPACT_SPEED = 110;
const WAKE_IMPACT_SPEED = 85;
const WALL_RESTITUTION = 0.16;
const SLEEP_LINEAR_SPEED = 18;
const SLEEP_ANGULAR_SPEED = 0.14;
const SLEEP_FRAMES = 42;
const PACK_GAP = 0.6;
const DEVELOPMENT_CHECKS = process.env.NODE_ENV !== 'production';

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function seededUnit(index: number, groupIndex: number) {
  let value = Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(groupIndex + 1, 0x85ebca77);
  value ^= value >>> 16;
  value = Math.imul(value, 0x7feb352d);
  value ^= value >>> 15;
  return (value >>> 0) / 4294967296;
}

function pillBounds(body: Body): Bounds {
  const sin = Math.abs(Math.sin(body.angle));
  const cos = Math.abs(Math.cos(body.angle));
  const width = body.w * body.scale;
  const height = body.h * body.scale;
  return {
    halfX: (cos * width + sin * height) / 2,
    halfY: (sin * width + cos * height) / 2,
  };
}

function pillInertia(body: Body) {
  const width = body.w * body.scale;
  const height = body.h * body.scale;
  return Math.max(0.001, body.mass * (width * width + height * height) / 12);
}

function pillKineticEnergy(body: Body) {
  return 0.5 * body.mass * (body.vx * body.vx + body.vy * body.vy)
    + 0.5 * pillInertia(body) * body.spin * body.spin;
}

function SkillCard({ group, groupIndex }: { group: SkillGroup; groupIndex: number }) {
  const cardRef = useRef<HTMLElement>(null);
  const pileRef = useRef<HTMLDivElement>(null);
  const pillRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const active = useInView(cardRef, { once: true, amount: 0.45, margin: '0px 0px -16% 0px' });
  const reduceMotion = useReducedMotion();
  const handleCardPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--skill-spot-x', `${event.clientX - bounds.left}px`);
    event.currentTarget.style.setProperty('--skill-spot-y', `${event.clientY - bounds.top}px`);
  };

  useEffect(() => {
    if (!active || !pileRef.current) return;

    const pile = pileRef.current;
    let raf = 0;
    let cancelled = false;
    let measuredWidth = 0;
    let measuredHeight = 0;
    let bodies: Body[] = [];

    const place = (body: Body) => {
      body.el.style.transform = `translate3d(${body.x - body.w / 2}px, ${body.y - body.h / 2}px, 0) rotate(${body.angle}rad) scale(${body.scale})`;
      body.el.style.zIndex = String(Math.max(1, Math.round(pile.clientHeight - body.y)));
    };

    const build = () => {
      const width = pile.clientWidth;
      const height = pile.clientHeight;
      if (width <= 0 || height <= 0) return;
      measuredWidth = width;
      measuredHeight = height;

      const usableWidth = Math.max(1, width - WORLD_GUTTER * 2);
      const usableHeight = Math.max(1, height - WORLD_GUTTER * 2);
      bodies = pillRefs.current
        .map((element, index) => {
          if (!element) return null;
          const w = element.offsetWidth;
          const h = element.offsetHeight;
          const diagonal = Math.hypot(w, h);
          // The diagonal cap guarantees every orientation can fit between both side walls and the floor.
          const baseScale = Math.min(1, usableWidth / diagonal, usableHeight / diagonal);
          const random = seededUnit(index, groupIndex);
          const lane = (index % 4 + 0.5) / 4;
          const launchRatio = index < 4
            ? clamp(lane + (random - 0.5) * 0.1, 0.08, 0.92)
            : 0.08 + random * 0.84;
          const body: Body = {
            el: element,
            w,
            h,
            baseScale,
            scale: baseScale,
            mass: Math.max(0.5, (w * baseScale) / 92),
            x: width / 2,
            y: 0,
            vx: (random - 0.5) * 30,
            vy: 0,
            angle: (random - 0.5) * 0.12,
            spin: (random - 0.5) * 1.8,
            active: false,
            sleeping: false,
            spawn: index * SPAWN_INTERVAL,
            restFrames: 0,
            firstStablePosition: null,
            wakeCount: 0,
          };
          const extent = pillBounds(body);
          body.x = clamp(width * launchRatio, WORLD_GUTTER + extent.halfX, width - WORLD_GUTTER - extent.halfX);
          body.y = WORLD_GUTTER + extent.halfY;
          element.style.visibility = 'hidden';
          place(body);
          return body;
        })
        .filter((body): body is Body => body !== null);

      const keepInside = (body: Body) => {
        const extent = pillBounds(body);
        const left = WORLD_GUTTER + extent.halfX;
        const right = width - WORLD_GUTTER - extent.halfX;
        if (body.x < left) {
          body.x = left;
          if (body.vx < 0) {
            body.vx = Math.abs(body.vx) > BOUNCE_SPEED ? -body.vx * WALL_RESTITUTION : 0;
          }
          body.spin *= 0.82;
        } else if (body.x > right) {
          body.x = right;
          if (body.vx > 0) {
            body.vx = Math.abs(body.vx) > BOUNCE_SPEED ? -body.vx * WALL_RESTITUTION : 0;
          }
          body.spin *= 0.82;
        }

        const ceiling = WORLD_GUTTER + extent.halfY;
        if (body.y < ceiling) {
          body.y = ceiling;
          if (body.vy < -BOUNCE_SPEED) {
            body.vy = -body.vy * WALL_RESTITUTION;
            body.vx *= 0.86;
            body.spin *= 0.72;
          } else {
            body.vy = 0;
          }
        }

        const floor = height - WORLD_GUTTER - extent.halfY;
        if (body.y > floor) {
          body.y = floor;
          if (body.vy > BOUNCE_SPEED) {
            body.vy = -body.vy * RESTITUTION;
            body.vx *= 0.78;
            body.spin *= 0.68;
          } else {
            body.vy = 0;
            body.vx *= 0.72;
            body.spin *= 0.66;
          }
        }
      };

      const insideWorld = (body: Body) => {
        const extent = pillBounds(body);
        const tolerance = 0.75;
        return body.x - extent.halfX >= WORLD_GUTTER - tolerance
          && body.x + extent.halfX <= width - WORLD_GUTTER + tolerance
          && body.y - extent.halfY >= WORLD_GUTTER - tolerance
          && body.y + extent.halfY <= height - WORLD_GUTTER + tolerance;
      };

      const fullyContained = (body: Body) => insideWorld(body);

      const supported = (body: Body) => {
        const own = pillBounds(body);
        if (body.y + own.halfY >= height - WORLD_GUTTER - 1.25) return true;

        return bodies.some((other) => {
          if (other === body || !other.active || other.y <= body.y) return false;
          const below = pillBounds(other);
          const horizontalOverlap = Math.min(body.x + own.halfX, other.x + below.halfX)
            - Math.max(body.x - own.halfX, other.x - below.halfX);
          const verticalGap = other.y - below.halfY - (body.y + own.halfY);
          return horizontalOverlap > Math.min(body.w * body.scale, other.w * other.scale) * 0.18
            && verticalGap >= -1.5
            && verticalGap < 2.75;
        });
      };

      const packDeterministically = () => {
        const tryPack = (shrink: number) => {
          const packed: Body[] = [];
          for (let index = 0; index < bodies.length; index += 1) {
            const body = bodies[index];
            body.scale = body.baseScale * shrink;
            body.mass = Math.max(0.5, (body.w * body.scale) / 92);
            body.angle = (seededUnit(index + 41, groupIndex) - 0.5) * 0.34;
            body.vx = 0;
            body.vy = 0;
            body.spin = 0;
            body.restFrames = SLEEP_FRAMES;
            body.active = true;
            body.sleeping = true;

            const extent = pillBounds(body);
            const minX = WORLD_GUTTER + extent.halfX;
            const maxX = width - WORLD_GUTTER - extent.halfX;
            const floorY = height - WORLD_GUTTER - extent.halfY;
            const lane = (index % 4 + 0.5) / 4;
            const candidates: number[] = [];

            if (index < 4) candidates.push(width * lane);
            for (let sample = 0; sample < 48; sample += 1) {
              const ratio = 0.06 + seededUnit(index * 67 + sample + 101, groupIndex) * 0.88;
              candidates.push(width * ratio);
            }
            for (const other of packed) {
              const otherExtent = pillBounds(other);
              candidates.push(other.x - otherExtent.halfX - extent.halfX - PACK_GAP);
              candidates.push(other.x + otherExtent.halfX + extent.halfX + PACK_GAP);
            }
            candidates.push(minX, maxX, width / 2);

            let bestX = Number.NaN;
            let bestY = Number.NEGATIVE_INFINITY;
            let bestTie = Number.NEGATIVE_INFINITY;
            const seen = new Set<string>();
            for (let candidateIndex = 0; candidateIndex < candidates.length; candidateIndex += 1) {
              const x = clamp(candidates[candidateIndex], minX, maxX);
              const key = x.toFixed(1);
              if (seen.has(key)) continue;
              seen.add(key);

              let y = floorY;
              for (const other of packed) {
                const otherExtent = pillBounds(other);
                const overlapX = Math.min(x + extent.halfX, other.x + otherExtent.halfX)
                  - Math.max(x - extent.halfX, other.x - otherExtent.halfX);
                const requiredSupport = other.y - otherExtent.halfY - extent.halfY - PACK_GAP;
                if (overlapX > 0 && requiredSupport < y) y = requiredSupport;
              }
              if (y - extent.halfY < WORLD_GUTTER) continue;

              const tie = seededUnit(index * 131 + candidateIndex + 701, groupIndex);
              if (y > bestY + 0.5 || (Math.abs(y - bestY) <= 0.5 && tie > bestTie)) {
                bestX = x;
                bestY = y;
                bestTie = tie;
              }
            }

            if (!Number.isFinite(bestX)) return false;
            body.x = bestX;
            body.y = bestY;
            place(body);
            packed.push(body);
          }
          return bodies.every((body) => fullyContained(body) && body.sleeping);
        };

        // Only pathological viewport/packing cases shrink the labels, and only as a last resort.
        for (const shrink of [1, 0.92, 0.84, 0.76, 0.68, 0.6, 0.52, 0.44, 0.36, 0.28, 0.2, 0.12]) {
          if (tryPack(shrink)) {
            for (const body of bodies) {
              body.firstStablePosition ??= { x: body.x, y: body.y, angle: body.angle, scale: body.scale };
            }
            return;
          }
        }
        if (DEVELOPMENT_CHECKS) console.error(`[skill physics] ${group.title} fallback could not fit its complete inventory.`);
      };

      const solveContacts = () => {
        for (let pass = 0; pass < CONTACT_PASSES; pass += 1) {
          for (let first = 0; first < bodies.length; first += 1) {
            for (let second = first + 1; second < bodies.length; second += 1) {
              const a = bodies[first];
              const b = bodies[second];
              if (!a.active || !b.active || (a.sleeping && b.sleeping)) continue;

              const aBounds = pillBounds(a);
              const bBounds = pillBounds(b);
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const overlapX = aBounds.halfX + bBounds.halfX - Math.abs(dx);
              const overlapY = aBounds.halfY + bBounds.halfY - Math.abs(dy);
              if (overlapX <= 0 || overlapY <= 0) continue;

              const verticalContact = overlapY <= overlapX;
              const sign = (verticalContact ? dy : dx) >= 0 ? 1 : -1;
              const penetration = verticalContact ? overlapY : overlapX;
              const relative = (verticalContact ? b.vy - a.vy : b.vx - a.vx) * sign;
              const impactSpeed = Math.max(0, -relative);

              // Sleeping bodies wake only on a real impact, not on gravity-sized contact noise.
              if (impactSpeed >= WAKE_IMPACT_SPEED) {
                if (a.sleeping) { a.sleeping = false; a.restFrames = 0; a.wakeCount += 1; }
                if (b.sleeping) { b.sleeping = false; b.restFrames = 0; b.wakeCount += 1; }
              }

              const invA = a.sleeping ? 0 : 1 / a.mass;
              const invB = b.sleeping ? 0 : 1 / b.mass;
              const inverseMass = invA + invB;
              if (inverseMass === 0) continue;

              // Slop and positional-only correction stop micro-jitter without adding velocity.
              const correction = Math.max(penetration - POSITION_SLOP, 0) * POSITION_CORRECTION;
              if (verticalContact) {
                a.y -= sign * correction * invA / inverseMass;
                b.y += sign * correction * invB / inverseMass;
              } else {
                a.x -= sign * correction * invA / inverseMass;
                b.x += sign * correction * invB / inverseMass;
              }

              if (impactSpeed === 0) continue;
              const bounce = impactSpeed >= BOUNCE_SPEED ? RESTITUTION : 0;
              const normalImpulse = (1 + bounce) * impactSpeed / inverseMass;
              const energyBefore = DEVELOPMENT_CHECKS ? pillKineticEnergy(a) + pillKineticEnergy(b) : 0;
              const reducedMass = 1 / inverseMass;
              const normalEnergyLoss = 0.5 * reducedMass * impactSpeed * impactSpeed * (1 - bounce * bounce);

              if (!a.sleeping) {
                if (verticalContact) a.vy -= normalImpulse * invA * sign;
                else a.vx -= normalImpulse * invA * sign;
              }
              if (!b.sleeping) {
                if (verticalContact) b.vy += normalImpulse * invB * sign;
                else b.vx += normalImpulse * invB * sign;
              }

              const tangentA = verticalContact ? a.vx : a.vy;
              const tangentB = verticalContact ? b.vx : b.vy;
              const frictionImpulse = clamp(
                (tangentB - tangentA) / inverseMass,
                -normalImpulse * 0.28,
                normalImpulse * 0.28,
              );
              if (!a.sleeping) {
                if (verticalContact) a.vx += frictionImpulse * invA;
                else a.vy += frictionImpulse * invA;
              }
              if (!b.sleeping) {
                if (verticalContact) b.vx -= frictionImpulse * invB;
                else b.vy -= frictionImpulse * invB;
              }

              if (impactSpeed >= SPIN_IMPACT_SPEED) {
                const offset = verticalContact ? dx / 2 : dy / 2;
                const armA = verticalContact
                  ? clamp(offset, -a.w * a.scale / 2, a.w * a.scale / 2)
                  : clamp(offset, -a.h * a.scale / 2, a.h * a.scale / 2);
                const armB = verticalContact
                  ? clamp(-offset, -b.w * b.scale / 2, b.w * b.scale / 2)
                  : clamp(-offset, -b.h * b.scale / 2, b.h * b.scale / 2);
                const deltaA = a.sleeping ? 0 : -sign * normalImpulse * armA * 0.12 / pillInertia(a);
                const deltaB = b.sleeping ? 0 : sign * normalImpulse * armB * 0.12 / pillInertia(b);
                const spinEnergyChange = (factor: number) => {
                  const energyA = a.sleeping ? 0 : 0.5 * pillInertia(a) * ((a.spin + deltaA * factor) ** 2 - a.spin ** 2);
                  const energyB = b.sleeping ? 0 : 0.5 * pillInertia(b) * ((b.spin + deltaB * factor) ** 2 - b.spin ** 2);
                  return energyA + energyB;
                };
                let spinFactor = 1;
                if (spinEnergyChange(1) > normalEnergyLoss * 0.08) {
                  let low = 0;
                  let high = 1;
                  for (let search = 0; search < 12; search += 1) {
                    const middle = (low + high) / 2;
                    if (spinEnergyChange(middle) <= normalEnergyLoss * 0.08) low = middle;
                    else high = middle;
                  }
                  spinFactor = low;
                }
                if (!a.sleeping) a.spin += deltaA * spinFactor;
                if (!b.sleeping) b.spin += deltaB * spinFactor;
              }

              if (DEVELOPMENT_CHECKS) {
                const energyAfter = pillKineticEnergy(a) + pillKineticEnergy(b);
                if (energyAfter > energyBefore + Math.max(0.02, energyBefore * 0.00001)) {
                  console.error(`[skill physics] ${group.title} contact injected kinetic energy.`, { before: energyBefore, after: energyAfter });
                }
              }
            }
          }
        }
      };

      const inventoryComplete = () => bodies.length === group.items.length
        && (group.title !== 'Cloud / DevOps' || bodies.length === 18);
      const allSettledAndContained = () => inventoryComplete() && bodies.every((body) => (
        body.active
        && body.sleeping
        && Math.abs(body.vx) < 0.01
        && Math.abs(body.vy) < 0.01
        && Math.abs(body.spin) < 0.001
        && fullyContained(body)
      ));

      const finish = () => {
        const beforeFinalization = DEVELOPMENT_CHECKS
          ? bodies.map((body) => ({ x: body.x, y: body.y, angle: body.angle, scale: body.scale }))
          : [];

        for (const body of bodies) {
          body.active = true;
          body.sleeping = true;
          body.restFrames = SLEEP_FRAMES;
          body.vx = 0;
          body.vy = 0;
          body.spin = 0;
          body.el.style.visibility = 'visible';
          place(body);
        }

        if (DEVELOPMENT_CHECKS) {
          bodies.forEach((body, index) => {
            const before = beforeFinalization[index];
            const movedAtFinalization = Math.hypot(body.x - before.x, body.y - before.y);
            const rotatedAtFinalization = Math.abs(body.angle - before.angle);
            const rescaledAtFinalization = Math.abs(body.scale - before.scale);
            if (movedAtFinalization > 0.5 || rotatedAtFinalization > 0.01 || rescaledAtFinalization > 0.001) {
              console.error(`[skill physics] ${group.title} finalization displaced ${body.el.textContent}.`, {
                movedAtFinalization, rotatedAtFinalization, rescaledAtFinalization,
              });
            }

            const firstStable = body.firstStablePosition;
            if (firstStable && body.wakeCount === 0) {
              const displacement = Math.hypot(body.x - firstStable.x, body.y - firstStable.y);
              const rotationDelta = Math.abs(body.angle - firstStable.angle);
              if (displacement > 1.5 || rotationDelta > 0.02 || Math.abs(body.scale - firstStable.scale) > 0.001) {
                console.error(`[skill physics] ${group.title} stable pill moved before finalization.`, {
                  pill: body.el.textContent, displacement, rotationDelta,
                });
              }
            }
          });
        }

        if (DEVELOPMENT_CHECKS && !allSettledAndContained()) {
          console.error(`[skill physics] ${group.title} final pile failed its containment/settling check.`);
        }
      };

      if (reduceMotion) {
        packDeterministically();
        finish();
        return;
      }

      let last = performance.now();
      let simulationTime = 0;
      const step = (dt: number) => {
        for (const body of bodies) {
          if (!body.active && simulationTime >= body.spawn) {
            body.active = true;
            body.el.style.visibility = 'visible';
          }
          if (!body.active || body.sleeping) continue;

          body.vy += GRAVITY * dt;
          body.vx *= Math.exp(-1.65 * dt);
          body.spin *= Math.exp(-1.15 * dt);
          body.x += body.vx * dt;
          body.y += body.vy * dt;
          body.angle += body.spin * dt;
          if (body.angle > 0.46) {
            body.angle = 0.46;
            if (body.spin > 0) body.spin = -body.spin * 0.12;
          } else if (body.angle < -0.46) {
            body.angle = -0.46;
            if (body.spin < 0) body.spin = -body.spin * 0.12;
          }
          keepInside(body);
        }

        solveContacts();
        for (const body of bodies) {
          if (!body.active) continue;
          keepInside(body);
          if (DEVELOPMENT_CHECKS && !insideWorld(body)) {
            console.error(`[skill physics] ${group.title} pill escaped its bounded world.`, body.el.textContent);
          }
          if (body.sleeping) continue;

          const settled = supported(body)
            && Math.hypot(body.vx, body.vy) < SLEEP_LINEAR_SPEED
            && Math.abs(body.spin) < SLEEP_ANGULAR_SPEED;
          body.restFrames = settled ? body.restFrames + 1 : 0;
          if (body.restFrames >= SLEEP_FRAMES) {
            body.sleeping = true;
            body.firstStablePosition ??= { x: body.x, y: body.y, angle: body.angle, scale: body.scale };
            body.vx = 0;
            body.vy = 0;
            body.spin = 0;
          }
          place(body);
        }
        simulationTime += dt;
      };

      const frame = (now: number) => {
        if (cancelled) return;
        const delta = Math.min((now - last) / 1000, 1 / 30);
        last = now;
        const steps = Math.max(1, Math.ceil(delta / FIXED_STEP));
        const dt = delta / steps;
        for (let index = 0; index < steps; index += 1) step(dt);

        if (allSettledAndContained()) return;
        if (simulationTime >= MAX_SIMULATION_SECONDS) {
          finish();
          return;
        }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };

    build();
    const observer = new ResizeObserver(() => {
      const width = pile.clientWidth;
      const height = pile.clientHeight;
      if (width === measuredWidth && height === measuredHeight) return;
      cancelAnimationFrame(raf);
      if (!cancelled) build();
    });
    observer.observe(pile);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [active, reduceMotion, group, groupIndex]);

  return (
    <article ref={cardRef} onPointerMove={handleCardPointerMove} className={`skill-card skill-card-${groupIndex + 1}`}>
      <div className="skill-card-head">
        <span className="skill-number">0{groupIndex + 1}</span>
        <h3>{group.title}</h3>
      </div>
      <p className="skill-note">{group.note}</p>
      <div ref={pileRef} className="skill-pile" role="list" aria-label={`${group.title} tools`}>
        {group.items.map(([label, Icon], index) => (
          <span
            key={label}
            ref={(element) => { pillRefs.current[index] = element; }}
            role="listitem"
            tabIndex={0}
            className={`skill-pill skill-pill-${index % 6}`}
            style={{ visibility: 'hidden' }}
          >
            <Icon size={15} aria-hidden="true" />
            <span>{label}</span>
          </span>
        ))}
      </div>
      <div className="skill-glass-floor" aria-hidden="true" />
    </article>
  );
}

export function SkillsShowcase({ group }: { group: 'foundation' | 'systems' }) {
  const indices = group === 'foundation' ? [0, 1] : [2, 3];
  return (
    <section
      id={group === 'foundation' ? 'skills' : undefined}
      className={`skills-section skills-${group}`}
      aria-label={group === 'foundation' ? 'Frontend and backend skills' : 'AI and cloud skills'}
    >
      {group === 'foundation' ? (
        <div className="skills-heading">
          <div>
            <p className="eyebrow">02 — TOOLS &amp; PRACTICE</p>
            <h2>The pieces behind<br />the product<span className="accent-text">.</span></h2>
          </div>
          <p className="muted">A practical toolkit across interfaces, services, applied AI, and the infrastructure that brings them together.</p>
        </div>
      ) : (
        <div className="skills-subheading">
          <p className="eyebrow">APPLIED INTELLIGENCE &amp; PRODUCTION SYSTEMS</p>
        </div>
      )}
      <div className="skills-grid">
        {indices.map((index) => (
          <SkillCard key={groups[index].title} group={groups[index]} groupIndex={index} />
        ))}
      </div>
    </section>
  );
}



