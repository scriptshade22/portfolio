import Matter from 'matter-js';

const { Body, Bodies, Composite, Engine, Query, Sleeping } = Matter;
const STEP_MS = 1000 / 120;
const WALL = 80;
const EDGE = 1; // Covers the sub-pixel difference between CSS arcs and their polygon.

type Pill = {
  element: HTMLElement;
  width: number;
  height: number;
  body?: Matter.Body;
};

function capsule(width: number, height: number, x: number, y: number, angle: number) {
  const radius = height / 2;
  const shaft = (width - height) / 2;
  const vertices = [];
  const capSegments = 16; // Smaller flat facets give a rounded end less purchase at rest.
  // Clockwise screen coordinates. The horizontal edges meet both caps at their tangents.
  for (const side of [1, -1]) {
    const start = side === 1 ? -Math.PI / 2 : Math.PI / 2;
    for (let i = 0; i <= capSegments; i++) {
      const a = start + i * Math.PI / capSegments;
      vertices.push({ x: side * shaft + radius * Math.cos(a), y: radius * Math.sin(a) });
    }
  }
  return Body.create({
    vertices, position: { x, y }, angle,
    restitution: 0.20, friction: 0.34, frictionStatic: 0.5, frictionAir: 0.007,
  });
}

function capsuleHalfExtents(body: Matter.Body) {
  return {
    x: Math.max(body.position.x - body.bounds.min.x, body.bounds.max.x - body.position.x),
    y: Math.max(body.position.y - body.bounds.min.y, body.bounds.max.y - body.position.y),
  };
}

// CSS transforms rotate the whole border box; use its full AABB for containment.
// Matter's capsule collider is slightly tighter at diagonal angles, so walls are
// inset by the maximum capsule-to-box difference below.
function rotatedHalfExtents(width: number, height: number, angle: number) {
  const c = Math.abs(Math.cos(angle));
  const s = Math.abs(Math.sin(angle));
  return { x: c * width / 2 + s * height / 2, y: s * width / 2 + c * height / 2 };
}

function clamp(value: number, min: number, max: number) {
  if (min > max) return (min + max) / 2;
  return Math.max(min, Math.min(max, value));
}

function boundaryInset(pills: Pill[]) {
  const capsuleToBoxGap = Math.max(0, ...pills.map(({ height }) =>
    height / 2 * (Math.SQRT2 - 1)));
  return EDGE + capsuleToBoxGap;
}

function safeHalfExtents(body: Matter.Body, pill: Pill, inset: number) {
  const visual = rotatedHalfExtents(pill.width, pill.height, body.angle);
  const physical = capsuleHalfExtents(body);
  return {
    x: Math.max(EDGE + visual.x, inset + physical.x),
    y: Math.max(EDGE + visual.y, inset + physical.y),
  };
}

function contained(body: Matter.Body, pill: Pill, width: number, height: number) {
  const extent = rotatedHalfExtents(pill.width, pill.height, body.angle);
  return body.position.x - extent.x >= EDGE - 0.25
    && body.position.x + extent.x <= width - EDGE + 0.25
    && body.position.y - extent.y >= EDGE - 0.25
    && body.position.y + extent.y <= height - EDGE + 0.25;
}

function angleFits(pill: Pill, width: number, height: number, inset: number, angle: number) {
  const body = capsule(pill.width, pill.height, 0, 0, angle);
  const extent = safeHalfExtents(body, pill, inset);
  return extent.x * 2 <= width && extent.y * 2 <= height;
}

function nearestFittingAngle(pill: Pill, width: number, height: number, inset: number, angle: number) {
  if (angleFits(pill, width, height, inset, angle)) return angle;
  const step = Math.PI / 72;
  for (let index = 1; index <= 36; index++) {
    for (const direction of [1, -1]) {
      const candidate = angle + direction * step * index;
      if (angleFits(pill, width, height, inset, candidate)) return candidate;
    }
  }
  return 0;
}
// Contacts come directly from Matter's narrow-phase collision detector. A side
// wall alone cannot put a body to sleep. This check never changes a pose.
function connectedToFloor(engine: Matter.Engine, floor: Matter.Body, count: number) {
  const neighbors = new Map<Matter.Body, Matter.Body[]>();
  for (const pair of engine.pairs.list) {
    if (!pair.isActive) continue;
    const { bodyA, bodyB } = pair;
    if ((bodyA.isStatic && bodyA !== floor) || (bodyB.isStatic && bodyB !== floor)) continue;
    for (const [a, b] of [[bodyA, bodyB], [bodyB, bodyA]]) {
      const list = neighbors.get(a);
      if (list) list.push(b);
      else neighbors.set(a, [b]);
    }
  }
  const connected = new Set([floor]);
  for (const body of connected) {
    for (const other of neighbors.get(body) ?? []) connected.add(other);
  }
  return connected.size === count + 1;
}

export function startPillWorld(bay: HTMLElement, elements: HTMLElement[], cardIndex: number, reduced: boolean) {
  const engine = Engine.create({ positionIterations: 8, velocityIterations: 6 });
  engine.gravity.y = 1.55;
  let width = 0;
  let height = 0;
  let pills: Pill[] = [];
  let floor: Matter.Body;
  let released = 0;
  let releaseIn = 0;
  let quietMs = 0;
  let raf = 0;
  let lastTime = 0;
  let accumulator = 0;
  let settled = false;
  let seed = (cardIndex + 1) * 673;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  // Mix label lengths in the release sequence while keeping DOM reading order.
  // Retain this order across measurements so resized bodies keep their identity.
  const releaseOrder = [...elements];
  for (let i = releaseOrder.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [releaseOrder[i], releaseOrder[j]] = [releaseOrder[j], releaseOrder[i]];
  }

  function drop(pill: Pill) {
    const inset = boundaryInset(pills);
    const existing = pills.slice(0, released).flatMap(p => p.body ? [p.body] : []);
    const angles = Array.from({ length: 16 }, () => (random() - 0.5) * 2.5);
    angles.push(0); // The responsive size model guarantees the horizontal pose fits.

    // A body is added only when its complete entrance pose is clear. If the
    // pile temporarily blocks the ceiling, keep simulating and retry shortly.
    for (const angle of angles) {
      const body = capsule(pill.width, pill.height, 0, 0, angle);
      const extent = safeHalfExtents(body, pill, inset);
      if (extent.x * 2 > width || extent.y * 2 > height) continue;

      const minX = extent.x;
      const maxX = width - extent.x;
      const travel = Math.max(0, maxX - minX);
      const y = extent.y;
      for (let attempt = 0; attempt < 10; attempt++) {
        const x = minX + random() * travel;
        Body.setPosition(body, { x, y });
        if (Query.collides(body, existing).length) continue;

        const inwardVelocity = (width / 2 - x) / width;
        Body.setVelocity(body, { x: (random() - 0.5) * 2.6 + inwardVelocity, y: 0.25 });
        // Give wider labels comparable tip speed to shorter ones.
        Body.setAngularVelocity(body, (random() - 0.5) * 0.08 * pill.height / pill.width);
        Composite.add(engine.world, body);
        pill.body = body;
        return true;
      }
    }
    return false;
  }
  function tick() {
    if (released < pills.length && releaseIn <= 0) {
      if (drop(pills[released])) {
        released++;
        releaseIn = 65 + random() * 160;
      } else {
        releaseIn = 50;
      }
    }
    releaseIn -= STEP_MS;
    Engine.update(engine, STEP_MS);
    if (released < pills.length) return;
    // Include the speed at the ends of long labels. A slow rock around a tip
    // can have very little centre-of-mass motion while still being visible.
    const quiet = pills.every((pill) => {
      const body = pill.body;
      return !!body
        && contained(body, pill, width, height)
        && Body.getSpeed(body) + Body.getAngularSpeed(body) * pill.width / 2 < 0.14;
    });
    quietMs = quiet ? quietMs + STEP_MS : 0;
    if (quietMs >= 650 && connectedToFloor(engine, floor, pills.length)) {
      for (const { body } of pills) if (body) Sleeping.set(body, true);
      settled = true;
      bay.dataset.physicsState = 'settled';
    }
  }

  function paint() {
    for (const { body, element, width: w, height: h } of pills) {
      if (!body) continue;
      element.style.transform = `translate3d(${body.position.x - w / 2}px, ${body.position.y - h / 2}px, 0) rotate(${body.angle}rad)`;
      element.style.visibility = 'visible';
    }
  }

  function frame(now: number) {
    raf = 0;
    if (reduced) {
      // Advance exactly the same drops and contacts offscreen. Bound the work
      // per paint so a static, dense card doesn't block the rest of the page.
      const deadline = performance.now() + 7;
      do { tick(); } while (!settled && performance.now() < deadline);
    } else {
      accumulator += Math.min(50, Math.max(0, now - lastTime));
      while (accumulator >= STEP_MS && !settled) {
        tick();
        accumulator -= STEP_MS;
      }
    }
    lastTime = now;
    if (!reduced || settled) paint();
    if (!settled) raf = requestAnimationFrame(frame);
  }

  function installBounds() {
    const boundary = { isStatic: true, friction: 0.1 };
    const inset = boundaryInset(pills);
    floor = Bodies.rectangle(width / 2, height - inset + WALL / 2, width + 2 * WALL, WALL, boundary);
    const ceiling = Bodies.rectangle(width / 2, inset - WALL / 2, width + 2 * WALL, WALL, boundary);
    const wallHeight = height + 2 * WALL;
    const wallY = height / 2;
    Composite.add(engine.world, [
      floor,
      ceiling,
      Bodies.rectangle(inset - WALL / 2, wallY, WALL, wallHeight, boundary),
      Bodies.rectangle(width - inset + WALL / 2, wallY, WALL, wallHeight, boundary),
    ]);
  }

  function measure() {
    const bayRect = bay.getBoundingClientRect();
    const nextWidth = bayRect.width;
    const nextHeight = bayRect.height;
    if (!nextWidth || !nextHeight) return;

    const next = releaseOrder.map(element => {
      // The used CSS border-box dimensions are the capsule's unrotated geometry.
      const style = getComputedStyle(element);
      return { element, width: parseFloat(style.width), height: parseFloat(style.height) };
    });
    const samePills = next.length === pills.length && next.every((pill, index) =>
      Math.abs(pill.width - pills[index].width) < 0.01
      && Math.abs(pill.height - pills[index].height) < 0.01);
    if (Math.abs(width - nextWidth) < 0.01 && Math.abs(height - nextHeight) < 0.01 && samePills) return;

    const old = pills;
    const oldWidth = width || nextWidth;
    const oldHeight = height || nextHeight;
    width = nextWidth;
    height = nextHeight;
    pills = next;

    Composite.clear(engine.world, false);
    Engine.clear(engine);
    installBounds();

    // Preserve bodies through real reflow; clamp their rotated extents inside
    // the new bay and let Matter resolve any new contacts naturally.
    const order = old.slice(0, released).map((pill, index) => ({ pill, index }))
      .sort((a, b) => b.pill.body!.position.y - a.pill.body!.position.y);
    const inset = boundaryInset(pills);
    for (const { index } of order) {
      const previous = old[index].body;
      if (!previous) continue;
      const pill = pills[index];
      const angle = nearestFittingAngle(pill, width, height, inset, previous.angle);
      const body = capsule(pill.width, pill.height, 0, 0, angle);
      const extent = safeHalfExtents(body, pill, inset);
      const minX = extent.x;
      const maxX = width - extent.x;
      const minY = extent.y;
      const maxY = height - extent.y;
      Body.setPosition(body, {
        x: clamp(previous.position.x * width / oldWidth, minX, maxX),
        y: clamp(previous.position.y + height - oldHeight, minY, maxY),
      });
      Body.setVelocity(body, Body.getVelocity(previous));
      Body.setAngularVelocity(body, angle === previous.angle ? Body.getAngularVelocity(previous) : 0);
      Composite.add(engine.world, body);
      pill.body = body;
    }

    quietMs = 0;
    settled = false;
    bay.dataset.physicsState = 'falling';
    if (old.length && !reduced) paint();
    lastTime = performance.now();
    accumulator = 0;
    if (!raf) raf = requestAnimationFrame(frame);
  }
  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(bay);
  for (const element of elements) observer.observe(element, { box: 'border-box' });
  return () => {
    observer.disconnect();
    cancelAnimationFrame(raf);
    Composite.clear(engine.world, false);
    Engine.clear(engine);
    delete bay.dataset.physicsState;
  };
}
