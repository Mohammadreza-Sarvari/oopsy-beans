/*
 * Oopsy Beans — content script.
 * Clumsy beans walk along the bottom of the page. Click one and it has a
 * (cartoon) accident. Drag one and throw it — high drops end in a splat.
 */
(() => {
  if (window.top !== window || globalThis.__oopsyBeansLoaded) return;
  globalThis.__oopsyBeansLoaded = true;

  const { CAST, buildBean, buildGhost, buildProp } = globalThis.OopsyCast;

  const DEFAULTS = { enabled: true, count: 12, size: 60, chaos: true, slice: true, ropes: true, scene: 'meadow', disabledSites: [] };
  const LIMITS = { count: [6, 20], size: [40, 86] }; // keep in step with the sliders in popup.html
  const GRAVITY = 2200; // px / s^2
  const WALL_SPLAT = 650; // px/s sideways: a throw this fast into the screen edge is a splat
  const PRESS_MS = 450; // hold this long on a bean (without moving) to start pumping it up
  const PUMP_MS = 1600; // ...and this much longer and it pops
  const SHAKES = 8; // direction changes within 1.2 s while carried = too dizzy
  const HOST = location.hostname;
  let settings = { ...DEFAULTS };

  // ---------------------------------------------------------------- helpers
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // pull saved values from older versions into the current slider ranges
  function normalize(s) {
    for (const [k, [lo, hi]] of Object.entries(LIMITS)) s[k] = clamp(Number(s[k]) || DEFAULTS[k], lo, hi);
    return s;
  }
  const t = (x, y, extra = '') => `translate(${x}px, ${-y}px) ${extra}`;

  function tween(ms, fn, ease = (k) => k) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / ms);
        fn(ease(k));
        if (k < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }
  const easeIn = (k) => k * k;
  const easeOut = (k) => 1 - (1 - k) * (1 - k);
  const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

  // ---------------------------------------------------------------- styles
  const CSS = `
  :host { all: initial; position: fixed !important; inset: 0 !important; pointer-events: none !important;
          z-index: 2147483646 !important; display: block !important; }
  .stage { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
  .critter { position: absolute; left: 0; bottom: 0; pointer-events: auto; cursor: grab;
             touch-action: none; user-select: none; -webkit-user-select: none; will-change: transform; }
  .critter.carried { cursor: grabbing; }
  .critter.busy { cursor: default; pointer-events: none; }
  .flip, .body { position: absolute; inset: 0; transform-origin: 50% 100%; }
  .bean-svg, .ghost-svg, .fx svg { width: 100%; height: 100%; display: block; overflow: visible; }

  .ko-eyes, .mouth-ko, .mouth-o { display: none; }
  .scared .mouth-smile { display: none; }
  .scared .mouth-o { display: inline; }
  .ko .open-eyes, .ko .mouth-smile, .ko .mouth-o { display: none; }
  .ko .ko-eyes, .ko .mouth-ko { display: inline; }
  .charred .torso { fill: #3B3640; }
  .charred .leg, .charred .arm { fill: #2A2630; stroke: #2A2630; }
  .charred .acc, .charred .shine, .charred .cheek { opacity: .25; }

  .leg { transform-box: fill-box; transform-origin: 50% 0%; }
  .arm-back { transform-box: fill-box; transform-origin: 100% 0%; }
  .arm-front { transform-box: fill-box; transform-origin: 0% 0%; }
  .walking .leg-l { animation: ob-step .34s ease-in-out infinite alternate; }
  .walking .leg-r { animation: ob-step .34s ease-in-out infinite alternate-reverse; }
  .walking .body { animation: ob-bob .17s ease-in-out infinite alternate; }
  .waving .arm-front { animation: ob-wave .22s ease-in-out infinite alternate; }
  .carried .arm-front { transform: rotate(-125deg); }
  .carried .arm-back { transform: rotate(125deg); }
  .carried .leg-l { animation: ob-step .12s linear infinite alternate; }
  .carried .leg-r { animation: ob-step .12s linear infinite alternate-reverse; }
  .carried .shadow, .airborne .shadow, .lying .shadow { opacity: 0; }
  @keyframes ob-step { from { transform: rotate(-24deg); } to { transform: rotate(24deg); } }
  @keyframes ob-bob { to { transform: translateY(-3%); } }
  @keyframes ob-wave { from { transform: rotate(-150deg); } to { transform: rotate(-100deg); } }

  .bubble { position: absolute; bottom: 100%; left: 50%; transform: translate(-50%, -8px);
            background: #fff; color: #2B2233; border: 2px solid #2B2233; border-radius: 12px;
            box-shadow: 0 2px 0 #2B2233; padding: 5px 10px; white-space: nowrap; pointer-events: none;
            font: 700 13px/1.25 ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif;
            opacity: 0; transition: opacity .15s; }
  .bubble.show { opacity: 1; }
  .bubble::after { content: ""; position: absolute; top: 100%; left: 50%; margin-left: -6px;
                   border: 6px solid transparent; border-top-color: #2B2233; }

  .fx { position: absolute; left: 0; bottom: 0; pointer-events: none; }
  .fx.text { white-space: nowrap; font: 900 24px/1 ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif;
             color: #FFD23F; -webkit-text-stroke: 2px #2B2233; paint-order: stroke fill; letter-spacing: .5px; }
  .fx .bubble { opacity: 1; font-size: 12px; }
  .fx .ring { position: absolute; inset: 0; transform: scaleY(.38); }
  .fx .spin { position: absolute; inset: 0; animation: ob-spin .9s linear infinite; }
  .fx .spin > div { position: absolute; width: 30%; height: 30%; left: 35%; top: 35%; }
  @keyframes ob-spin { to { transform: rotate(360deg); } }
  .slash { position: absolute; left: 0; top: 0; height: 5px; margin-top: -2.5px; border-radius: 3px;
           transform-origin: 0 50%; pointer-events: none;
           background: linear-gradient(90deg, rgba(255,255,255,0), #fff 70%);
           box-shadow: 0 0 10px #9EE7FF, 0 0 3px #5FC8FF; }
  .half { position: absolute; inset: 0; }
  .half > .piece { position: absolute; }
  .fx.cliff { box-sizing: border-box; border: 2.5px solid #2B2233; border-bottom: 0; border-radius: 10px 10px 0 0;
              background: linear-gradient(#5CC556 0 8px, #3E9B3A 8px 11px, #A27A55 11px); }
  .rope { position: absolute; top: 0; width: 6px; margin-left: -3px; height: 100%; border-radius: 0 0 3px 3px;
          transform-origin: 50% 0; pointer-events: none; box-shadow: 0 0 0 1.5px #2B2233;
          background: repeating-linear-gradient(-50deg, #C08A4A 0 4px, #8A5C2A 4px 8px); }
  .rope::after { content: ""; position: absolute; left: -3px; bottom: -4px; width: 12px; height: 8px;
                 border-radius: 50%; background: #8A5C2A; box-shadow: 0 0 0 1.5px #2B2233; }
  .rope.fallen::after { display: none; }
  .climbing .arm-front { animation: ob-climb-f .3s ease-in-out infinite alternate; }
  .climbing .arm-back { animation: ob-climb-b .3s ease-in-out infinite alternate; }
  .climbing .leg-l { animation: ob-step .3s ease-in-out infinite alternate; }
  .climbing .leg-r { animation: ob-step .3s ease-in-out infinite alternate-reverse; }
  .climbing .shadow { opacity: 0; }
  .climb-still .arm-front, .climb-still .arm-back, .climb-still .leg { animation-play-state: paused; }
  @keyframes ob-climb-f { from { transform: rotate(-150deg); } to { transform: rotate(-105deg); } }
  @keyframes ob-climb-b { from { transform: rotate(105deg); } to { transform: rotate(150deg); } }
  .juice { position: absolute; left: 0; bottom: 0; border-radius: 50%; border: 2px solid #2B2233; pointer-events: none; }
  .scenery { position: absolute; left: 0; right: 0; bottom: 0; pointer-events: none; overflow: hidden; }
  .scenery .sky { position: absolute; inset: 0; }
  .scenery .orb { position: absolute; border-radius: 50%; }
  .scenery .land { position: absolute; left: 0; bottom: 0; width: 100%; display: block; }
  .scenery .cloud { position: absolute; left: 0; width: 90px; height: 28px; background: #fff; border-radius: 99px;
                    opacity: .92; animation: ob-drift linear infinite; }
  .scenery .cloud::before, .scenery .cloud::after { content: ""; position: absolute; background: #fff; border-radius: 50%; }
  .scenery .cloud::before { width: 42px; height: 42px; left: 14px; top: -20px; }
  .scenery .cloud::after { width: 32px; height: 32px; left: 44px; top: -13px; }
  .scenery .deco { position: absolute; line-height: 1; }
  .scenery .star { position: absolute; width: 3px; height: 3px; border-radius: 50%; background: #fff;
                   animation: ob-twinkle 2.4s ease-in-out infinite alternate; }
  .scenery .flake { position: absolute; top: -8px; width: 6px; height: 6px; border-radius: 50%; background: #fff;
                    opacity: .9; animation: ob-fall linear infinite; }
  @keyframes ob-drift { from { transform: translateX(-140px); } to { transform: translateX(calc(100vw + 40px)); } }
  @keyframes ob-twinkle { from { opacity: .2; } to { opacity: 1; } }
  @keyframes ob-fall { to { transform: translate(-30px, var(--fall)); } }
  @media (prefers-reduced-motion: reduce) {
    .scenery .cloud, .scenery .star, .scenery .flake { animation: none; }
    .scenery .flake { display: none; }
  }
  `;

  // ---------------------------------------------------------------- stage
  let root = null;
  let stage = null;
  let rafId = 0;
  let lastFrame = 0;
  const critters = new Set();

  function mount() {
    if (root) return;
    root = document.createElement('oopsy-beans-root');
    const shadow = root.attachShadow({ mode: 'closed' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    shadow.adoptedStyleSheets = [sheet];
    stage = document.createElement('div');
    stage.className = 'stage';
    shadow.appendChild(stage);
    document.documentElement.appendChild(root);
    lastFrame = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function unmount() {
    if (!root) return;
    cancelAnimationFrame(rafId);
    root.remove();
    root = stage = scenery = null;
    ropes = [];
    sceneKey = '';
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    for (const c of critters) c.update(dt, now);
    rafId = requestAnimationFrame(loop);
  }

  function fx(node, x, y, w, h, cls = '') {
    const d = document.createElement('div');
    d.className = `fx ${cls}`.trim();
    if (w != null) d.style.width = `${w}px`;
    if (h != null) d.style.height = `${h}px`;
    d.style.transform = t(x, y);
    if (node) d.append(node);
    stage.append(d);
    return d;
  }

  function popText(text, x, y, color) {
    const d = fx(null, x, y, null, null, 'text');
    d.textContent = text;
    if (color) d.style.color = color;
    d.animate(
      [
        { transform: t(x, y, 'scale(.3) rotate(-12deg)'), opacity: 0 },
        { transform: t(x, y + 14, 'scale(1.15) rotate(-6deg)'), opacity: 1, offset: 0.25 },
        { transform: t(x, y + 30, 'scale(1) rotate(-4deg)'), opacity: 1, offset: 0.75 },
        { transform: t(x, y + 40, 'scale(.9) rotate(-4deg)'), opacity: 0 },
      ],
      { duration: 1100, easing: 'ease-out', fill: 'forwards' },
    ).finished.then(() => d.remove());
  }

  function bumpOopsies() {
    try {
      chrome.storage.local.get({ koCount: 0 }).then(({ koCount }) =>
        chrome.storage.local.set({ koCount: koCount + 1 }),
      ).catch(() => {});
    } catch { /* extension was reloaded; ignore */ }
  }

  // ---------------------------------------------------------------- lines
  const CHATTER = [
    'La la la~', 'Nice website!', 'I’m SO careful.', 'What could go wrong?', 'Hi there!',
    'Is that a banana?', 'I read the terms!', 'Safety third!', '*whistles*', 'Ooh, pixels!',
  ];
  const CARRIED = ['Wheee!', 'Put me down!', 'I can fly!', 'Not so high!', 'Waaah!'];
  const LANDED = ['Phew!', 'Nailed it.', 'Again! Again!', 'My legs!'];

  // ---------------------------------------------------------------- critter
  class Critter {
    constructor(cast, index = 0) {
      this.cast = cast;
      this.size = settings.size;
      this.w = this.size;
      this.h = Math.round(this.size * 1.3);
      this.speed = this.size * rand(0.8, 1.1);
      this.dir = Math.random() < 0.5 ? 1 : -1;
      this.x = this.dir === 1 ? -this.w * (1 + index * 1.6) : innerWidth + this.w * index * 1.6;
      this.y = 0;
      this.vx = 0;
      this.vy = 0;
      this.state = 'walk';
      this.entering = true;
      this.timer = rand(2, 5);
      this.busy = false;
      this.dying = false;
      this.peakY = 0;
      this.thrown = false;
      this.nextChaos = performance.now() + rand(45, 100) * 1000;

      this.el = document.createElement('div');
      this.el.className = 'critter';
      this.el.style.width = `${this.w}px`;
      this.el.style.height = `${this.h}px`;
      this.el.title = `${cast.name} — click me (if you dare)`;
      this.flip = document.createElement('div');
      this.flip.className = 'flip';
      this.body = document.createElement('div');
      this.body.className = 'body';
      this.body.append(buildBean(cast));
      this.flip.append(this.body);
      this.bubble = document.createElement('div');
      this.bubble.className = 'bubble';
      this.el.append(this.flip, this.bubble);

      this.el.addEventListener('pointerdown', (e) => this.onDown(e));
      this.el.addEventListener('pointermove', (e) => this.onMove(e));
      this.el.addEventListener('pointerup', (e) => this.onUp(e));
      this.el.addEventListener('pointercancel', (e) => this.onUp(e));
      this.el.addEventListener('click', (e) => e.stopPropagation());
      this.el.addEventListener('contextmenu', (e) => e.stopPropagation());

      stage.append(this.el);
      this.render();
    }

    get onScreen() {
      return this.x > 0 && this.x < innerWidth - this.w;
    }

    render() {
      this.el.style.transform = `translate3d(${this.x}px, ${-this.y}px, 0)`;
      this.flip.style.transform = `scaleX(${this.dir})`;
      this.el.classList.toggle('walking', this.state === 'walk' || this.state === 'goto');
      this.el.classList.toggle('airborne', this.y > 2);
      this.el.classList.toggle('climbing', this.state === 'climb');
      this.el.classList.toggle('climb-still', this.state === 'climb' && this.climbPause > 0);
    }

    say(text, ms = 1400) {
      this.bubble.textContent = text;
      this.bubble.classList.add('show');
      clearTimeout(this.sayTimer);
      this.sayTimer = setTimeout(() => this.bubble.classList.remove('show'), ms);
      return sleep(Math.min(ms, 900));
    }

    update(dt, now) {
      const W = innerWidth;
      switch (this.state) {
        case 'walk': {
          this.x += this.dir * this.speed * dt;
          if (this.entering) {
            // walking in from off-screen: keep going until fully visible
            if (this.onScreen) this.entering = false;
            else if ((this.dir > 0 && this.x > W) || (this.dir < 0 && this.x < -this.w)) this.dir = -this.dir;
          } else if (this.x < 0) {
            this.x = 0;
            this.dir = 1;
          } else if (this.x > W - this.w) {
            this.x = Math.max(0, W - this.w);
            this.dir = -1;
          }
          this.timer -= dt;
          if (this.timer <= 0 && this.onScreen) this.decide();
          break;
        }
        case 'idle':
          this.timer -= dt;
          if (this.timer <= 0) {
            this.el.classList.remove('waving');
            this.state = 'walk';
            this.timer = rand(2, 6);
          }
          break;
        case 'goto': {
          const dx = this.target - this.x;
          const step = this.speed * this.gotoSpeed * dt;
          if (Math.abs(dx) <= step) {
            this.x = this.target;
            this.state = 'scripted';
            const done = this.onArrive;
            this.onArrive = null;
            if (done) done();
          } else {
            this.dir = Math.sign(dx);
            this.x += this.dir * step;
          }
          break;
        }
        case 'air': {
          this.vy -= GRAVITY * dt;
          this.y += this.vy * dt;
          this.x += this.vx * dt;
          this.peakY = Math.max(this.peakY, this.y);
          const wall = this.x < 0 ? -1 : this.x > W - this.w ? 1 : 0;
          if (wall && this.thrown && Math.abs(this.vx) > WALL_SPLAT && this.y > 4) {
            this.x = clamp(this.x, 0, W - this.w);
            this.thrown = false;
            this.vx = this.vy = 0;
            this.wallSide = wall;
            this.runGag(GAGS.wall);
            break;
          }
          if (this.x < 0) { this.x = 0; this.vx = Math.abs(this.vx) * 0.5; }
          if (this.x > W - this.w) { this.x = W - this.w; this.vx = -Math.abs(this.vx) * 0.5; }
          if (this.thrown && this.vy < -150 && this.crashInto(this.y - this.vy * dt)) break;
          if (this.y <= 0) {
            this.y = 0;
            this.land();
          }
          break;
        }
        case 'climb': {
          this.x = this.rope.x() - this.w / 2; // follows the rope if the window is resized
          if (this.climbPause > 0) {
            this.climbPause -= dt;
            break;
          }
          this.y += this.climbDir * this.climbSpeed * dt;
          if (this.climbDir > 0 && this.y >= this.climbTop) {
            this.y = this.climbTop;
            this.climbDir = -1;
            this.climbPause = rand(1.5, 3.5);
            this.say(pick(['Nice view up here!', 'Look how high I am!', 'Don’t look down…', 'I can see my house!']), 1600);
          } else if (this.climbDir < 0 && this.y <= 0) {
            this.y = 0;
            this.dir = this.rope.side < 0 ? 1 : -1;
            this.offRope();
            this.state = 'walk';
            this.timer = rand(1, 3);
          }
          break;
        }
        default:
          break; // 'carried', 'scripted' — positions driven elsewhere
      }

      if (settings.chaos && !this.busy && (this.state === 'walk' || this.state === 'idle')
          && this.onScreen && now > this.nextChaos) {
        this.nextChaos = now + rand(60, 140) * 1000;
        this.mishap();
      }
      this.render();
    }

    decide() {
      const r = Math.random();
      this.timer = rand(2, 6);
      if (settings.ropes && Math.random() < 0.15 && this.goClimb()) return;
      if (r < 0.4) {
        this.state = 'idle';
        this.timer = rand(1, 2.5);
        if (Math.random() < 0.35) this.el.classList.add('waving');
      } else if (r < 0.55) {
        this.jump(rand(500, 700));
      } else if (r < 0.7) {
        this.dir = -this.dir;
      } else if (r < 0.82) {
        this.say(pick(CHATTER));
      }
    }

    jump(vy, vx = 0) {
      this.offRope();
      this.state = 'air';
      this.vy = vy;
      this.vx = vx;
      this.peakY = this.y;
      this.thrown = false;
    }

    land() {
      const fall = this.peakY;
      const wasThrown = this.thrown;
      this.thrown = false;
      this.vx = 0;
      this.vy = 0;
      this.el.classList.remove('scared');
      if (wasThrown && fall > Math.max(170, this.h * 2.2)) {
        this.runGag(GAGS.splat);
        return;
      }
      this.fallCause = null;
      this.state = 'walk';
      this.timer = rand(1.5, 4);
      this.body.animate(
        [{ transform: 'scale(1.18, .8)' }, { transform: 'scale(.95, 1.05)' }, { transform: 'none' }],
        { duration: 260, easing: 'ease-out' },
      );
      if (wasThrown) this.say(pick(LANDED), 1200);
    }

    // Dropped/thrown bean coming down on top of another one: both are done for.
    crashInto(prevY) {
      for (const other of critters) {
        if (other === this || other.busy || other.dying || other.drag || other.y > 2) continue;
        const overlap = Math.min(this.x + this.w, other.x + other.w) - Math.max(this.x, other.x);
        if (overlap < Math.min(this.w, other.w) * 0.35) continue;
        // feet must be coming down through the other bean's head
        if (this.y > other.h * 0.9 || prevY < other.h * 0.25) continue;
        this.thrown = false;
        this.vx = this.vy = 0;
        this.y = other.h * 0.9;
        this.x = clamp(other.x + (this.x - other.x) * 0.5, 0, innerWidth - this.w);
        popText('DOUBLE OOPS!', other.x - other.w * 0.2, other.h * 1.6, '#FF4D6D');
        other.runGag(GAGS.crushed);
        this.runGag(GAGS.landedOn);
        return true;
      }
      return false;
    }

    walkTo(x, speedMul = 1.3) {
      return new Promise((resolve) => {
        this.target = clamp(x, 0, innerWidth - this.w);
        this.gotoSpeed = speedMul;
        this.onArrive = resolve;
        this.state = 'goto';
      });
    }

    // ---------------- pointer
    onDown(e) {
      if (this.busy || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      this.el.setPointerCapture(e.pointerId);
      this.drag = {
        id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false,
        ox: e.clientX - this.x, oy: innerHeight - e.clientY - this.y,
        lx: e.clientX, ly: e.clientY, lt: performance.now(), vx: 0, vy: 0,
        flips: [], sgn: 0, run: 0,
      };
      clearTimeout(this.pressTimer);
      if (this.state !== 'climb') this.pressTimer = setTimeout(() => this.startPump(), PRESS_MS);
    }

    onMove(e) {
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      e.preventDefault();
      if (this.pump) return; // being pumped up: hold still
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) {
        d.moved = true;
        clearTimeout(this.pressTimer);
        this.offRope();
        this.state = 'carried';
        this.el.classList.remove('waving');
        this.el.classList.add('carried', 'scared');
        this.say(pick(CARRIED), 1500);
      }
      if (!d.moved) return;
      const now = performance.now();
      if (this.trackShake(d, e.clientX - d.lx, now)) return;
      const dtm = Math.max(1, now - d.lt) / 1000;
      d.vx = d.vx * 0.5 + ((e.clientX - d.lx) / dtm) * 0.5;
      d.vy = d.vy * 0.5 + ((d.ly - e.clientY) / dtm) * 0.5;
      d.lx = e.clientX; d.ly = e.clientY; d.lt = now;
      this.x = clamp(e.clientX - d.ox, -this.w * 0.3, innerWidth - this.w * 0.7);
      this.y = Math.max(0, innerHeight - e.clientY - d.oy);
    }

    onUp(e) {
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      this.drag = null;
      e.stopPropagation();
      clearTimeout(this.pressTimer);
      if (this.pump) {
        this.stopPump();
        return;
      }
      if (d.moved) {
        this.el.classList.remove('carried');
        this.jump(clamp(d.vy, -1200, 1200), clamp(d.vx, -1000, 1000));
        this.thrown = true;
        this.peakY = this.y;
      } else if (e.type === 'pointerup' && this.state === 'climb') {
        this.fallOffRope(pick(['Hey! Don’t poke me up here!', 'Whoa, whoa, WHOA!']));
      } else if (e.type === 'pointerup') {
        this.mishap();
      }
    }

    // ---------------- ropes
    goClimb() {
      const free = ropes.filter((r) => !r.cut && !r.climber);
      if (!free.length) return false;
      const mid = this.x + this.w / 2;
      const rope = free.reduce((a, b) => (Math.abs(a.x() - mid) < Math.abs(b.x() - mid) ? a : b));
      rope.climber = this;
      this.rope = rope;
      this.target = rope.x() - this.w / 2;
      this.gotoSpeed = 1.2;
      this.onArrive = () => this.startClimb(rope);
      this.state = 'goto';
      this.say(pick(['Ooh, a rope!', 'Race you to the top!', 'Climbing time!']), 1200);
      return true;
    }

    startClimb(rope) {
      if (this.rope !== rope || rope.climber !== this || rope.cut || this.busy) {
        this.offRope();
        this.state = 'walk';
        return;
      }
      this.state = 'climb';
      this.climbDir = 1;
      this.climbPause = 0;
      this.climbSpeed = this.size * rand(1.3, 1.8);
      this.climbTop = innerHeight * rand(0.3, 0.65);
    }

    offRope() {
      if (this.rope && this.rope.climber === this) this.rope.climber = null;
      this.rope = null;
    }

    // rope cut or bean poked: let go and drop. land() turns a high fall into a splat.
    fallOffRope(line) {
      this.offRope();
      this.el.classList.add('scared');
      this.say(line || pick(['Uh oh.', 'Nooooo!', 'Who cut that?!']), 1200);
      this.fallCause = 'rope';
      this.state = 'air';
      this.vx = 0;
      this.vy = 0;
      this.peakY = this.y;
      this.thrown = true;
    }

    // Shaking a carried bean back and forth makes it dizzy. Counts direction changes,
    // ignoring small jitters, and returns true once the bean has had enough.
    trackShake(d, dx, now) {
      if (Math.abs(dx) < 1) return false;
      const sgn = Math.sign(dx);
      if (sgn === d.sgn || !d.sgn) {
        d.run += dx;
        d.sgn = sgn;
        return false;
      }
      if (Math.abs(d.run) > 25) {
        d.flips = d.flips.filter((t) => now - t < 1200);
        d.flips.push(now);
        if (d.flips.length === Math.ceil(SHAKES / 2)) this.say(pick(['Stop shaking me!', 'Whoa whoa whoa!']), 1000);
      }
      d.sgn = sgn;
      d.run = dx;
      if (d.flips.length < SHAKES) return false;
      this.drag = null;
      clearTimeout(this.pressTimer);
      try { this.el.releasePointerCapture(d.id); } catch { /* already released */ }
      this.runGag(GAGS.dizzy);
      return true;
    }

    // Press and hold: the bean puffs up. Let go in time and it shrinks back; hold on and it pops.
    startPump() {
      if (!this.drag || this.drag.moved || this.busy || this.dying) return;
      this.state = 'scripted';
      this.el.classList.remove('waving');
      this.el.classList.add('scared');
      this.say(pick(['Hey! What are you doing?', 'I feel… puffy.', 'Not so tight!']), 1500);
      this.pump = { t0: performance.now(), raf: 0 };
      const step = (now) => {
        if (!this.pump) return;
        const k = Math.min(1, (now - this.pump.t0) / PUMP_MS);
        const wob = Math.sin(now / 35) * 0.05 * k;
        this.body.style.transform = `scale(${1 + 0.8 * k + wob}, ${1 + 0.55 * k - wob})`;
        if (k > 0.75 && !this.pump.warned) {
          this.pump.warned = true;
          this.say('I’m gonna POP!', 1200);
        }
        if (k < 1) {
          this.pump.raf = requestAnimationFrame(step);
          return;
        }
        this.pump = null;
        this.drag = null;
        this.inflated = this.body.style.transform;
        this.body.style.transform = '';
        this.runGag(GAGS.pop);
      };
      this.pump.raf = requestAnimationFrame(step);
    }

    stopPump() {
      cancelAnimationFrame(this.pump.raf);
      this.pump = null;
      const from = this.body.style.transform || 'none';
      this.body.style.transform = '';
      this.body.animate([{ transform: from }, { transform: 'none' }], { duration: 350, easing: 'cubic-bezier(.3,1.6,.6,1)' });
      this.el.classList.remove('scared');
      this.state = 'walk';
      this.timer = rand(1, 3);
      this.say(pick(['Phew!', 'Never do that again.', 'Still in one piece!']), 1200);
    }

    // ---------------- mishaps
    mishap(name) {
      const signature = GAGS[this.cast.signature];
      const gag = GAGS[name] || (signature && Math.random() < 0.5 ? signature : pick(RANDOM_GAGS));
      this.runGag(gag);
    }

    async runGag(gag) {
      if (this.busy) return;
      this.offRope();
      this.busy = true;
      this.state = 'scripted';
      this.el.classList.remove('waving', 'carried');
      this.el.classList.add('busy');
      this.bubble.classList.remove('show');
      let lesson = 'Be careful out there!';
      try {
        lesson = await gag(this);
      } catch (err) {
        if (stage) console.warn('[Oopsy Beans]', err); // otherwise the page was torn down mid-gag
      }
      await this.die(lesson);
    }

    async die(lesson) {
      if (!stage) return;
      this.dying = true;
      this.el.classList.remove('scared', 'walking');
      this.el.classList.add('ko');
      this.state = 'scripted';
      bumpOopsies();

      // dizzy stars
      const headX = this.x + this.w * 0.5;
      const ring = document.createElement('div');
      ring.className = 'ring';
      const spin = document.createElement('div');
      spin.className = 'spin';
      for (let i = 0; i < 3; i++) {
        const st = document.createElement('div');
        const a = (i / 3) * Math.PI * 2;
        st.style.transform = `translate(${Math.cos(a) * 120}%, ${Math.sin(a) * 120}%)`;
        st.append(buildProp('star'));
        spin.append(st);
      }
      ring.append(spin);
      const starsY = this.starsY ?? this.lyingDown ? this.w * 0.55 : this.squashed ? this.h * 0.42 : this.h * 0.82;
      const starsX = this.lyingDown ? this.x + this.w * 0.5 - this.dir * this.h * 0.45 : headX;
      if (!this.sliced) {
        const stars = fx(ring, starsX - this.w * 0.45, starsY, this.w * 0.9, this.w * 0.9);
        await sleep(1300);
        stars.remove();
      } else {
        await sleep(700);
      }

      // ghost + lesson
      const gw = this.w * 0.85;
      const gx = clamp((this.lyingDown ? starsX : headX) - gw / 2, 0, innerWidth - gw);
      const gy = this.lyingDown ? this.w * 0.2 : this.h * 0.3;
      const ghost = fx(buildGhost(this.cast), gx, gy, gw, gw * 1.2);
      const tip = document.createElement('div');
      tip.className = 'bubble';
      tip.textContent = lesson;
      ghost.append(tip);
      this.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, delay: 900, fill: 'forwards' });
      for (const piece of this.leftovers || []) {
        piece.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, delay: 900, fill: 'forwards' })
          .finished.then(() => piece.remove());
      }
      await ghost.animate(
        [
          { transform: t(gx, gy, 'scale(.4)'), opacity: 0 },
          { transform: t(gx, gy + 30, 'scale(1)'), opacity: 0.95, offset: 0.15 },
          { transform: t(gx - 10, gy + 80), opacity: 0.95, offset: 0.45 },
          { transform: t(gx + 10, gy + 130), opacity: 0.9, offset: 0.75 },
          { transform: t(gx, gy + 190), opacity: 0 },
        ],
        { duration: 3400, easing: 'ease-in-out', fill: 'forwards' },
      ).finished;
      ghost.remove();
      this.destroy();
      setTimeout(sync, rand(800, 2500));
    }

    destroy() {
      this.offRope();
      clearTimeout(this.pressTimer);
      if (this.pump) cancelAnimationFrame(this.pump.raf);
      this.pump = null;
      critters.delete(this);
      clearTimeout(this.sayTimer);
      this.el.remove();
    }
  }

  // ---------------------------------------------------------------- the gags
  // is there `dist` px of screen in front of the bean's middle?
  const roomAhead = (c, dist) => {
    const front = c.x + c.w / 2 + c.dir * dist;
    return front >= 0 && front <= innerWidth;
  };

  function shakeStage(px = 6, ms = 350) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const frames = [];
    for (let i = 0; i < 8; i++) frames.push({ transform: `translate(${rand(-px, px)}px, ${rand(-px, px)}px)` });
    frames.push({ transform: 'none' });
    stage.animate(frames, { duration: ms, easing: 'linear' });
  }

  // Each gag animates the critter into its accident and returns a lesson.
  const GAGS = {
    async banana(c) {
      const pw = c.w * 0.62;
      const ph = pw * 0.5;
      const bx = clamp(c.x + c.w / 2 - pw / 2 + c.dir * c.w * 1.4, 0, innerWidth - pw);
      const peel = fx(buildProp('banana'), bx, 0, pw, ph);
      peel.animate([{ transform: t(bx, 30), opacity: 0 }, { transform: t(bx, 0), opacity: 1 }], { duration: 250 });
      await c.say(pick(['Ooh, a snack!', 'Free banana!', 'A yellow skateboard!']), 1000);
      await c.walkTo(bx + pw / 2 - c.w / 2, 1.4);
      c.el.classList.add('scared');
      c.lyingDown = true;
      c.el.classList.add('lying');
      peel.animate(
        [{ transform: t(bx, 0) }, { transform: t(bx + c.dir * c.w * 1.5, 0, `rotate(${c.dir * 200}deg)`), opacity: 0 }],
        { duration: 700, easing: 'ease-out', fill: 'forwards' },
      ).finished.then(() => peel.remove());
      await c.body.animate(
        [
          { transform: 'none' },
          { transform: `translateY(${-c.h * 0.75}px) rotate(-160deg)`, offset: 0.45 },
          { transform: `translateY(${-c.w * 0.3}px) rotate(-90deg)` },
        ],
        { duration: 700, easing: 'ease-in', fill: 'forwards' },
      ).finished;
      popText('WHUMP!', c.x - c.dir * c.h * 0.3, c.w * 0.6);
      return pick(['Watch your step!', 'Bin your banana peels!']);
    },

    async flowerpot(c) {
      await c.say(pick(['What a lovely sky!', 'Nice day for a stroll!', 'Is it raining?']), 1100);
      const pw = c.w * 0.55;
      const ph = pw * 1.17;
      const px = c.x + c.w / 2 - pw / 2;
      const startY = innerHeight + 20;
      const hitY = c.h * 0.86;
      const pot = fx(buildProp('pot'), px, startY, pw, ph);
      setTimeout(() => c.el.classList.add('scared'), 350);
      await pot.animate([{ transform: t(px, startY) }, { transform: t(px, hitY) }], {
        duration: 620, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards',
      }).finished;
      popText('BONK!', c.x + c.w * 0.6, c.h * 1.1);
      c.squashed = true;
      c.body.animate([{ transform: 'scale(1.45, .4)' }], { duration: 110, easing: 'ease-out', fill: 'forwards' });
      const flyX = px + c.dir * c.w * 1.2;
      pot.animate(
        [
          { transform: t(px, hitY) },
          { transform: t((px + flyX) / 2, hitY + 50, `rotate(${c.dir * 90}deg)`), offset: 0.35 },
          { transform: t(flyX, 0, `rotate(${c.dir * 180}deg)`), opacity: 1, offset: 0.8 },
          { transform: t(flyX, 0, `rotate(${c.dir * 180}deg)`), opacity: 0 },
        ],
        { duration: 1400, easing: 'ease-in', fill: 'forwards' },
      ).finished.then(() => pot.remove());
      await sleep(350);
      return pick(['Look up sometimes!', 'Keep pots off ledges!']);
    },

    async zap(c) {
      const bw = c.w * 0.6;
      const bh = bw * 0.73;
      const bx = clamp(c.x + c.w / 2 - bw / 2 + c.dir * c.w * 1.2, 0, innerWidth - bw);
      const btn = fx(buildProp('button'), bx, 0, bw, bh);
      btn.animate([{ transform: t(bx, 0, 'scale(0)') }, { transform: t(bx, 0, 'scale(1)') }], {
        duration: 300, easing: 'cubic-bezier(.3,1.6,.6,1)',
      });
      await c.say(pick(['What does THIS do?', 'A big red button!', 'Don’t mind if I do!']), 1100);
      await c.walkTo(bx + bw / 2 - c.w / 2, 1.2);
      c.body.animate([{ transform: 'none' }, { transform: 'scale(1.1,.85)' }, { transform: 'none' }], { duration: 220 });
      btn.querySelector('.btn-top')?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(6px)' }], {
        duration: 120, fill: 'forwards',
      });
      await sleep(120);
      popText('ZZZAP!', c.x - c.w * 0.1, c.h * 1.05, '#7DF9FF');
      const shake = [];
      for (let i = 0; i < 12; i++) {
        shake.push({
          transform: `translate(${i % 2 ? 4 : -4}px, ${i % 3 ? -2 : 1}px)`,
          filter: i % 2 ? 'brightness(3.2) saturate(0)' : 'brightness(1) invert(1)',
        });
      }
      await c.body.animate(shake, { duration: 700, easing: 'steps(12)' }).finished;
      c.el.classList.add('charred');
      for (let i = 0; i < 3; i++) {
        const pw = c.w * 0.45;
        const sx = c.x + c.w * (0.15 + i * 0.25);
        const sy = c.h * 0.8;
        const p = fx(buildProp('puff'), sx, sy, pw, pw * 0.75);
        p.animate(
          [{ transform: t(sx, sy, 'scale(.3)'), opacity: 0.9 }, { transform: t(sx + rand(-10, 10), sy + 70, 'scale(1.3)'), opacity: 0 }],
          { duration: 1500, delay: i * 180, easing: 'ease-out', fill: 'both' },
        ).finished.then(() => p.remove());
      }
      btn.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, delay: 1200, fill: 'forwards' })
        .finished.then(() => btn.remove());
      await sleep(400);
      return pick(['Don’t press mystery buttons!', 'Read the label first!']);
    },

    async balloon(c) {
      const bw = c.w * 0.45;
      const bh = bw * 2.5;
      const holder = document.createElement('div');
      holder.style.cssText = `position:absolute;width:${bw}px;height:${bh}px;left:${c.w * 0.62}px;bottom:${c.h * 0.45}px;`;
      holder.append(buildProp('balloon'));
      c.flip.append(holder);
      holder.animate([{ transform: 'scale(0)', transformOrigin: '50% 100%' }, { transform: 'scale(1)', transformOrigin: '50% 100%' }], {
        duration: 350, easing: 'cubic-bezier(.3,1.6,.6,1)',
      });
      await c.say(pick(['A balloon!!', 'Is this how planes work?']), 1100);
      const x0 = c.x;
      const top = innerHeight * rand(0.6, 0.75);
      c.say('Wheeee!', 1800);
      await tween(2400, (k) => {
        c.y = top * k;
        c.x = clamp(x0 + Math.sin(k * Math.PI * 3) * c.w * 0.6, 0, innerWidth - c.w);
      }, easeInOut);
      await c.say('Uh oh.', 900);
      const r = holder.getBoundingClientRect();
      holder.remove();
      popText('POP!', r.left, innerHeight - r.top - 10, '#FF4D6D');
      c.el.classList.add('scared');
      const y0 = c.y;
      const dur = Math.sqrt((2 * y0) / GRAVITY) * 1000;
      await tween(dur, (k) => { c.y = y0 * (1 - k); }, easeIn);
      c.y = 0;
      c.squashed = true;
      await c.body.animate([{ transform: 'scale(1.6,.35)' }], { duration: 90, fill: 'forwards' }).finished;
      popText('SPLAT!', c.x - c.w * 0.2, c.h * 0.5, '#FF8A3D');
      return pick(['Balloons aren’t airplanes!', 'Know when to let go!']);
    },

    async trip(c) {
      await c.say(pick(['Gotta go fast!', 'Running is SO safe!', 'Can’t stop now!']), 900);
      await c.walkTo(c.x + c.dir * c.w * 2.4, 3);
      c.el.classList.add('scared');
      c.lyingDown = true;
      c.el.classList.add('lying');
      const slide = c.dir * c.w * 0.5;
      const x0 = c.x;
      tween(500, (k) => { c.x = clamp(x0 + slide * k, 0, innerWidth - c.w); }, easeOut);
      await c.body.animate(
        [
          { transform: 'none' },
          { transform: `translateY(${-c.h * 0.25}px) rotate(30deg)`, offset: 0.3 },
          { transform: `translateY(${-c.w * 0.3}px) rotate(90deg)` },
        ],
        { duration: 480, easing: 'ease-in', fill: 'forwards' },
      ).finished;
      popText('THUD!', c.x + c.dir * c.h * 0.4, c.w * 0.7);
      return pick(['Walk, don’t run!', 'Look where you’re going!']);
    },

    async anvil(c) {
      const cx = c.x + c.w / 2;
      const sw = c.w * 1.3;
      const sx = cx - sw / 2;
      const sy = -sw * 0.07;
      const shade = fx(null, sx, sy, sw, sw * 0.2);
      Object.assign(shade.style, {
        borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(0,0,0,.45), rgba(0,0,0,0))',
      });
      stage.insertBefore(shade, c.el); // under the bean's feet
      shade.animate([{ transform: t(sx, sy, 'scale(.1)'), opacity: 0 }, { transform: t(sx, sy, 'scale(1)'), opacity: 1 }], {
        duration: 1500, easing: 'ease-in', fill: 'forwards',
      });
      await c.say(pick(['Is it getting dark?', 'Lovely weather!', 'Why so shady?']), 900);
      c.el.classList.add('scared');
      await c.say(pick(['…is that a bird?', 'Uh oh.']), 700);

      const aw = c.w * 1.1;
      const ah = aw * 0.7;
      const ax = cx - aw / 2;
      const hitY = c.h * 0.2;
      const anvil = fx(buildProp('anvil'), ax, innerHeight + 20, aw, ah);
      await anvil.animate([{ transform: t(ax, innerHeight + 20) }, { transform: t(ax, hitY) }], {
        duration: 420, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards',
      }).finished;
      c.squashed = true;
      c.body.animate([{ transform: 'scale(1.5,.2)' }], { duration: 80, easing: 'ease-out', fill: 'forwards' });
      shade.remove();
      shakeStage();
      popText('CLANG!', cx - c.w * 0.5, hitY + ah + 10, '#DDE3EA');
      anvil.animate([{ transform: t(ax, hitY) }, { transform: t(ax, hitY + 12) }, { transform: t(ax, hitY) }], {
        duration: 260, easing: 'ease-out', fill: 'forwards',
      });
      c.leftovers = [anvil];
      c.starsY = hitY + ah * 0.9;
      await sleep(450);
      return pick(['Look up! Anvils love gravity.', 'Never stand under heavy things!']);
    },

    async rake(c) {
      const L = c.h * 0.95;
      if (!roomAhead(c, c.w * 1.3 + L)) c.dir = -c.dir;
      const d = c.dir;
      const px = c.x + c.w / 2 + d * c.w * 1.3; // where the tines are
      const rh = L * 0.16;
      const rx = d > 0 ? px - L * 0.05 : px - L * 0.95;
      const art = buildProp('rake');
      if (d < 0) art.style.transform = 'scaleX(-1)';
      const rake = fx(art, rx, 0, L, rh);
      rake.style.transformOrigin = d > 0 ? '5% 100%' : '95% 100%';
      rake.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
      await c.say(pick(['Lovely garden!', 'Nice lawn!', 'Smells like grass!']), 1000);
      await c.walkTo(px - c.w / 2, 1.3);
      await rake.animate([{ transform: t(rx, 0) }, { transform: t(rx, 0, `rotate(${-d * 80}deg)`) }], {
        duration: 150, easing: 'ease-in', fill: 'forwards',
      }).finished;
      popText('WHACK!', c.x + c.w * 0.4, c.h * 0.9);
      c.el.classList.add('scared');
      c.lyingDown = true;
      c.el.classList.add('lying');
      rake.animate(
        [
          { transform: t(rx, 0, `rotate(${-d * 80}deg)`) },
          { transform: t(rx, 0, `rotate(${-d * 15}deg)`), offset: 0.5 },
          { transform: t(rx, 0, `rotate(${-d * 25}deg)`), offset: 0.7 },
          { transform: t(rx, 0), opacity: 1, offset: 0.85 },
          { transform: t(rx, 0), opacity: 0 },
        ],
        { duration: 1600, delay: 150, easing: 'ease-out', fill: 'forwards' },
      ).finished.then(() => rake.remove());
      await c.body.animate(
        [
          { transform: 'none' },
          { transform: 'rotate(-12deg)', offset: 0.25 },
          { transform: `translateY(${-c.w * 0.3}px) rotate(-90deg)` },
        ],
        { duration: 650, easing: 'ease-in', fill: 'forwards' },
      ).finished;
      popText('THUD!', c.x - d * c.h * 0.3, c.w * 0.7);
      return pick(['Put your tools away!', 'Watch where you step!']);
    },

    // Noodle's signature: walks off a cliff with its nose in a book.
    async cliff(c) {
      if (!roomAhead(c, c.w * 2)) c.dir = -c.dir;
      const d = c.dir;
      const ch = Math.min(c.h * 1.8, innerHeight * 0.4);
      const cw = c.w * 2.4;
      const edgeX = c.x + c.w / 2 + d * c.w * 0.9;
      const cliffX = d > 0 ? edgeX - cw : edgeX;
      const cliff = fx(null, cliffX, -ch, cw, ch, 'cliff');
      stage.insertBefore(cliff, c.el);
      c.leftovers = [cliff];

      const book = document.createElement('div');
      book.style.cssText = `position:absolute;width:${c.w * 0.5}px;height:${c.w * 0.33}px;left:${c.w * 0.58}px;bottom:${c.h * 0.38}px;`;
      book.append(buildProp('book'));
      c.flip.append(book);
      book.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.3,1.6,.6,1)' });
      await c.say(pick(['Ooh, a good book!', 'Chapter 1: Walking.', 'Just one more page…']), 1100);

      c.say('Hmm hmm…', 1200);
      cliff.animate([{ transform: t(cliffX, -ch) }, { transform: t(cliffX, 0) }], {
        duration: 900, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards',
      });
      await tween(900, (k) => { c.y = ch * k; }, easeOut);
      c.say(pick(['Step 2: look ahead…', 'Fascinating!', 'Page 47…']), 1600);
      await c.walkTo(edgeX + d * c.w * 0.55 - c.w / 2, 0.6);

      // the long cartoon pause
      await sleep(600);
      const r = book.getBoundingClientRect();
      book.remove();
      const flying = fx(buildProp('book'), r.left, innerHeight - r.bottom, r.width, r.height);
      flying.animate(
        [
          { transform: t(r.left, innerHeight - r.bottom) },
          { transform: t(r.left - d * 20, innerHeight - r.bottom + 50, `rotate(${-d * 160}deg)`), opacity: 0 },
        ],
        { duration: 700, easing: 'ease-out', fill: 'forwards' },
      ).finished.then(() => flying.remove());
      c.el.classList.add('scared');
      await c.say('Uh oh.', 900);
      await sleep(250);

      const y0 = c.y;
      await tween(Math.sqrt((2 * y0) / GRAVITY) * 1000, (k) => { c.y = y0 * (1 - k); }, easeIn);
      c.y = 0;
      c.squashed = true;
      await c.body.animate([{ transform: 'scale(1.6,.35)' }], { duration: 90, fill: 'forwards' }).finished;
      popText('SPLAT!', c.x - c.w * 0.2, c.h * 0.5, '#FF8A3D');
      return pick(['Look up from your book!', 'Read sitting down!', 'Mind the edge!']);
    },

    // Swiped clean in two. c.sliceAngle is the swipe direction (screen radians).
    async slice(c) {
      const a = c.sliceAngle || 0;
      const deg = (a * 180) / Math.PI;
      const D = Math.ceil(Math.hypot(c.w, c.h));
      const cx = c.x + c.w / 2;
      const cy = c.y + c.h / 2;
      // which way is "up" from the cut, in the stage's y-up coordinates
      const nx = Math.sin(a);
      const ny = Math.cos(a);
      const swing = c.sliceSpeed ? clamp(c.sliceSpeed, 600, 4000) : 1500;
      const sx = Math.cos(a) * swing * 0.12;
      const sy = -Math.sin(a) * swing * 0.12;

      c.sliced = true;
      c.el.style.visibility = 'hidden';
      c.leftovers = [];
      popText(pick(['SLICE!', 'SWISH!', 'CHOP!', 'KA-SHING!']), cx - c.w * 0.4, cy + c.h * 0.4, '#9EE7FF');

      // jellybean juice
      for (let i = 0; i < 10; i++) {
        const r = c.w * rand(0.06, 0.13);
        const dot = document.createElement('div');
        dot.className = 'juice';
        dot.style.width = dot.style.height = `${r}px`;
        dot.style.background = i % 3 ? c.cast.color : '#fff';
        stage.append(dot);
        const ang = rand(0, Math.PI * 2);
        const dist = c.w * rand(0.6, 1.4);
        const ex = cx + Math.cos(ang) * dist;
        const ey = Math.max(0, cy + Math.sin(ang) * dist - c.h * 0.6);
        dot.animate(
          [{ transform: t(cx, cy, 'scale(1)'), opacity: 1 }, { transform: t(ex, ey, 'scale(.3)'), opacity: 0 }],
          { duration: rand(450, 800), easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' },
        ).finished.then(() => dot.remove());
      }

      const flights = [1, -1].map((side) => {
        // outer box spins/falls; .half is rotated to the cut and clipped to one side;
        // .piece un-rotates so the bean inside stays upright
        const box = fx(null, cx - D / 2, cy - D / 2, D, D);
        const half = document.createElement('div');
        half.className = 'half';
        half.style.transform = `rotate(${deg}deg)`;
        half.style.clipPath = side > 0 ? 'inset(0 0 50% 0)' : 'inset(50% 0 0 0)';
        const piece = document.createElement('div');
        piece.className = 'piece scared lying'; // .lying hides the ground shadow
        Object.assign(piece.style, {
          width: `${c.w}px`, height: `${c.h}px`,
          left: `${(D - c.w) / 2}px`, top: `${(D - c.h) / 2}px`, transform: `rotate(${-deg}deg)`,
        });
        const flip = c.flip.cloneNode(true);
        piece.append(flip);
        half.append(piece);
        box.append(half);
        c.leftovers.push(box);

        // little physics sim baked into keyframes
        let px = cx - D / 2;
        let py = cy - D / 2;
        let vx = nx * side * rand(160, 260) + sx;
        let vy = ny * side * rand(160, 260) + sy + 380;
        const spin = side * rand(180, 380) * (Math.random() < 0.5 ? 1 : -1);
        const floor = c.h * 0.22 - D / 2;
        const frames = [];
        let rot = 0;
        let ms = 0;
        const dt = 1 / 60;
        for (let i = 0; i < 240; i++) {
          frames.push({ transform: t(px, py, `rotate(${rot}deg)`), offset: null });
          vy -= GRAVITY * dt;
          px = clamp(px + vx * dt, -D * 0.3, innerWidth - D * 0.7);
          py += vy * dt;
          rot += spin * dt;
          ms += dt * 1000;
          if (py <= floor) { py = floor; break; }
        }
        const restRot = Math.round(rot / 90) * 90 + side * 90; // settle flat-ish on the ground
        frames.push({ transform: t(px, py, `rotate(${rot}deg)`) });
        frames.push({ transform: t(px, py + 6, `rotate(${(rot + restRot) / 2}deg)`) });
        frames.push({ transform: t(px, py, `rotate(${restRot}deg)`) });
        return box.animate(frames, { duration: Math.max(300, ms) + 220, easing: 'linear', fill: 'forwards' }).finished;
      });
      await Promise.all(flights);
      c.y = 0;
      popText('THUNK!', c.x, c.h * 0.4);
      return pick(['Stay away from sharp swipes!', 'Knives are not toys!', 'Two halves don’t make a whole bean.']);
    },

    // a bean fell on this one
    async crushed(c) {
      c.el.classList.add('scared');
      c.squashed = true;
      await c.body.animate(
        [{ transform: 'none' }, { transform: 'scale(1.65,.35)' }],
        { duration: 160, easing: 'cubic-bezier(.5,0,1,.5)', fill: 'forwards' },
      ).finished;
      popText('SQUISH!', c.x - c.w * 0.1, c.h * 0.5, '#FF8A3D');
      await sleep(250);
      return pick(['Look up! Beans fall from the sky.', 'Never stand under a flying bean!']);
    },

    // the bean that did the falling: lands on a friend, then tumbles off onto its back
    async landedOn(c) {
      c.el.classList.add('scared');
      const y0 = c.y;
      await tween(160, (k) => { c.y = y0 - (y0 - c.h * 0.35) * k; }, easeIn);
      popText('BONK!', c.x + c.w * 0.5, c.y + c.h, '#FFD23F');
      c.lyingDown = true;
      c.el.classList.add('lying');
      const side = Math.random() < 0.5 ? -1 : 1;
      const x0 = c.x;
      const y1 = c.y;
      tween(520, (k) => {
        c.x = clamp(x0 + side * c.w * 0.9 * k, 0, innerWidth - c.w);
        c.y = Math.max(0, y1 + 60 * Math.sin(k * Math.PI) - y1 * k);
      }, easeOut);
      await c.body.animate(
        [{ transform: 'none' }, { transform: `translateY(${-c.w * 0.3}px) rotate(${side * 90}deg)` }],
        { duration: 520, easing: 'ease-in', fill: 'forwards' },
      ).finished;
      c.y = 0;
      popText('THUD!', c.x + side * c.h * 0.4, c.w * 0.7);
      return pick(['Don’t use friends as cushions!', 'Two beans, one bad idea.']);
    },

    // thrown hard into the edge of the screen
    async wall(c) {
      const side = c.wallSide || 1;
      c.dir = side; // face the wall, so the wall is at the right edge of .body
      c.x = side > 0 ? innerWidth - c.w * 0.92 : -c.w * 0.08; // torso flush with the edge
      c.render();
      c.el.classList.add('scared');
      const flat = { transform: 'scale(.35,1.15)', transformOrigin: '100% 50%' };
      await c.body.animate([{ transform: 'none', transformOrigin: '100% 50%' }, flat], { duration: 80, fill: 'forwards' }).finished;
      shakeStage(4, 200);
      popText('SPLAT!', side > 0 ? innerWidth - c.w * 1.7 : c.w * 0.2, c.y + c.h * 0.9, '#FF8A3D');
      await sleep(600);
      const y0 = c.y;
      if (y0 > 2) {
        popText('squeeeak…', side > 0 ? innerWidth - c.w * 1.9 : c.w * 0.3, y0 + c.h * 0.4, '#fff');
        await tween(clamp(y0 * 4, 400, 1800), (k) => { c.y = y0 * (1 - k); });
      }
      c.y = 0;
      c.lyingDown = true;
      c.el.classList.add('lying');
      await c.body.animate(
        [flat, { transform: `translateY(${-c.w * 0.3}px) rotate(-90deg)`, transformOrigin: '50% 100%' }],
        { duration: 450, easing: 'ease-in', fill: 'forwards' },
      ).finished;
      popText('FLOP!', c.x - side * c.h * 0.3, c.w * 0.7);
      return pick(['Walls don’t move. Ever.', 'Don’t throw your friends!']);
    },

    // held down until it popped: zips around like a let-go balloon, then flops down
    async pop(c) {
      const from = c.inflated || 'scale(1.8,1.55)';
      const cx = c.x + c.w / 2;
      const cy = c.y + c.h / 2;
      popText('POP!', c.x - c.w * 0.1, c.y + c.h * 1.2, '#FF4D6D');
      shakeStage(3, 150);
      for (let i = 0; i < 10; i++) {
        const r = c.w * rand(0.07, 0.12);
        const dot = document.createElement('div');
        dot.className = 'juice';
        dot.style.width = dot.style.height = `${r}px`;
        dot.style.background = i % 2 ? c.cast.color : '#fff';
        stage.append(dot);
        const a = rand(0, Math.PI * 2);
        const dist = c.w * rand(0.8, 1.5);
        dot.animate(
          [{ transform: t(cx, cy), opacity: 1 }, { transform: t(cx + Math.cos(a) * dist, Math.max(0, cy + Math.sin(a) * dist)), opacity: 0 }],
          { duration: rand(400, 700), easing: 'ease-out', fill: 'forwards' },
        ).finished.then(() => dot.remove());
      }
      c.say('Pffffffft!', 1500);
      const spin = c.body.animate(
        [{ transform: from, transformOrigin: '50% 50%' }, { transform: 'scale(1) rotate(1080deg)', transformOrigin: '50% 50%' }],
        { duration: 1300, easing: 'ease-out', fill: 'forwards' },
      );
      const pts = [[c.x, c.y]];
      for (let i = 0; i < 4; i++) pts.push([rand(0, innerWidth - c.w), rand(c.h, Math.max(c.h * 1.5, innerHeight * 0.45))]);
      await tween(1300, (k) => {
        const f = Math.min(3.999, k * 4);
        const i = Math.floor(f);
        const u = f - i;
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[i + 1];
        c.x = x0 + (x1 - x0) * u;
        c.y = y0 + (y1 - y0) * u;
        c.dir = x1 >= x0 ? 1 : -1;
      });
      const y0 = c.y;
      await tween(Math.sqrt((2 * y0) / GRAVITY) * 1000, (k) => { c.y = y0 * (1 - k); }, easeIn);
      c.y = 0;
      c.squashed = true;
      spin.cancel();
      await c.body.animate([{ transform: 'scale(1.5,.35)' }], { duration: 90, fill: 'forwards' }).finished;
      popText('FLOMP!', c.x - c.w * 0.2, c.h * 0.5, '#FF8A3D');
      return pick(['Don’t squeeze too hard!', 'Beans aren’t balloons!']);
    },

    // shaken while carried: drops, wobbles, keels over
    async dizzy(c) {
      c.el.classList.remove('carried', 'waving');
      c.el.classList.add('scared');
      c.body.animate([{ filter: 'none' }, { filter: 'hue-rotate(70deg) saturate(.75)' }], { duration: 500, fill: 'forwards' });
      popText('WOOZY!', c.x - c.w * 0.2, c.y + c.h * 1.1, '#9BE36B');
      const y0 = c.y;
      if (y0 > 2) {
        await tween(Math.sqrt((2 * y0) / GRAVITY) * 1000, (k) => { c.y = y0 * (1 - k); }, easeIn);
        c.y = 0;
        await c.body.animate([{ transform: 'scale(1.2,.8)' }, { transform: 'none' }], { duration: 200 }).finished;
      }
      c.say(pick(['The room is spinning…', 'I don’t feel so good…', 'Which way is up?']), 1600);
      const wobble = [];
      for (let i = 0; i < 7; i++) wobble.push({ transform: `rotate(${(i % 2 ? 1 : -1) * (8 + i * 2)}deg)` });
      wobble.push({ transform: 'none' });
      await c.body.animate(wobble, { duration: 1300, easing: 'ease-in-out' }).finished;
      c.lyingDown = true;
      c.el.classList.add('lying');
      await c.body.animate(
        [{ transform: 'none' }, { transform: `translateY(${-c.w * 0.3}px) rotate(-90deg)` }],
        { duration: 450, easing: 'ease-in', fill: 'forwards' },
      ).finished;
      popText('THUD!', c.x - c.dir * c.h * 0.3, c.w * 0.7);
      return pick(['Don’t shake your friends!', 'Gentle hands, happy beans.']);
    },

    async splat(c) {
      c.el.classList.add('scared');
      c.squashed = true;
      await c.body.animate([{ transform: 'scale(1.7,.3)' }], { duration: 90, fill: 'forwards' }).finished;
      popText('SPLAT!', c.x - c.w * 0.2, c.h * 0.4, '#FF8A3D');
      await sleep(200);
      if (c.fallCause === 'rope') return pick(['Never trust a rope you didn’t tie!', 'Check your rope before you climb!']);
      return pick(['Gravity: still undefeated.', 'Don’t trust strangers’ hands!']);
    },
  };
  const RANDOM_GAGS = [GAGS.banana, GAGS.flowerpot, GAGS.zap, GAGS.balloon, GAGS.trip, GAGS.anvil, GAGS.rake];


  // ---------------------------------------------------------------- scenery
  // A strip of landscape along the bottom of the page, drawn behind the beans.
  // The sky fades to transparent at the top so the page shows through.
  const SCENES = {
    meadow: { sky: '#BDE6FF', orb: '#FFE066', far: '#8BD17C', near: '#5DB85A', ground: '#4FA24D', clouds: 3, deco: ['🌼', '🌷', '🌱', '🍄'] },
    sky:    { sky: '#9FD8FF', orb: '#FFF3A8', far: '#FFFFFF', near: '#EEF6FF', ground: '#FFFFFF', clouds: 5, puffy: true },
    beach:  { sky: '#AEE4FF', orb: '#FFD23F', far: '#3BA7E0', near: '#F3D98B', ground: '#EBCB72', clouds: 2, deco: ['🐚', '🦀', '⭐', '🌴'] },
    sunset: { sky: '#FFB37A', orb: '#FF6B4A', far: '#B5689A', near: '#6E4B8C', ground: '#563A73', clouds: 2, deco: ['🌾', '🌾'] },
    night:  { sky: '#1E2A5A', orb: '#FFF6D5', far: '#2F4A6B', near: '#22374F', ground: '#1A2B3E', clouds: 0, stars: 26, deco: ['🍄', '🌙'] },
    snow:   { sky: '#D6E8F5', orb: '#FFFFFF', far: '#E8F1F8', near: '#FFFFFF', ground: '#F4F8FB', clouds: 2, flakes: 22, deco: ['⛄', '🌲', '🌲'] },
  };

  const SVGNS = 'http://www.w3.org/2000/svg';
  function hills(colors, puffy) {
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 1200 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('class', 'land');
    const paths = puffy
      ? ['M0 62 Q40 30 90 52 Q130 22 190 50 Q240 26 300 54 Q350 28 410 52 Q470 24 530 50 Q590 30 650 54 Q700 22 770 50 Q830 28 880 52 Q940 24 1000 50 Q1060 30 1110 54 Q1160 32 1200 50 V100 H0Z',
         'M0 78 Q50 52 110 74 Q170 50 230 76 Q290 54 350 74 Q410 50 470 76 Q530 54 590 74 Q650 52 710 76 Q770 50 830 74 Q890 54 950 76 Q1010 52 1070 74 Q1130 54 1200 72 V100 H0Z']
      : ['M0 58 Q150 18 300 52 T600 46 T900 40 T1200 52 V100 H0Z',
         'M0 76 Q200 46 400 72 T800 66 T1200 70 V100 H0Z'];
    [colors.far, colors.near].forEach((fill, i) => {
      const path = document.createElementNS(SVGNS, 'path');
      path.setAttribute('d', paths[i]);
      path.setAttribute('fill', fill);
      svg.append(path);
    });
    const ground = document.createElementNS(SVGNS, 'rect');
    Object.entries({ x: 0, y: 86, width: 1200, height: 14, fill: colors.ground }).forEach(([k, v]) => ground.setAttribute(k, v));
    svg.append(ground);
    return svg;
  }

  let scenery = null;
  let sceneKey = '';

  function renderScenery() {
    const theme = SCENES[settings.scene];
    const key = theme ? `${settings.scene}:${settings.size}` : '';
    if (key === sceneKey) return;
    sceneKey = key;
    scenery?.remove();
    scenery = null;
    if (!theme || !stage) return;

    const size = settings.size;
    const H = Math.round(size * 2.6);
    const landH = Math.round(size * 0.9);
    const el = document.createElement('div');
    el.className = 'scenery';
    el.style.height = `${H}px`;

    const sky = document.createElement('div');
    sky.className = 'sky';
    sky.style.background = `linear-gradient(to bottom, ${theme.sky}00 0%, ${theme.sky}55 50%, ${theme.sky}C0 100%)`;
    el.append(sky);

    const orb = document.createElement('div');
    orb.className = 'orb';
    const o = Math.round(size * 0.7);
    Object.assign(orb.style, {
      width: `${o}px`, height: `${o}px`, right: '8%', bottom: `${landH + size * 0.6}px`,
      background: theme.orb, boxShadow: `0 0 ${o * 0.6}px ${theme.orb}`,
    });
    el.append(orb);

    for (let i = 0; i < (theme.stars || 0); i++) {
      const s = document.createElement('div');
      s.className = 'star';
      s.style.left = `${rand(0, 100)}%`;
      s.style.bottom = `${rand(landH, H * 0.85)}px`;
      s.style.animationDelay = `${rand(0, 2.4)}s`;
      el.append(s);
    }

    for (let i = 0; i < theme.clouds; i++) {
      const c = document.createElement('div');
      c.className = 'cloud';
      const dur = rand(60, 110);
      c.style.bottom = `${rand(landH + size * 0.3, H - 40)}px`;
      c.style.scale = rand(0.6, 1.1).toFixed(2);
      c.style.animationDuration = `${dur}s`;
      c.style.animationDelay = `${-rand(0, dur)}s`; // start mid-drift, already spread across the screen
      el.append(c);
    }

    for (let i = 0; i < (theme.flakes || 0); i++) {
      const f = document.createElement('div');
      f.className = 'flake';
      const dur = rand(6, 12);
      f.style.left = `${rand(0, 100)}%`;
      f.style.setProperty('--fall', `${H + 10}px`);
      f.style.scale = rand(0.5, 1.2).toFixed(2);
      f.style.animationDuration = `${dur}s`;
      f.style.animationDelay = `${-rand(0, dur)}s`;
      el.append(f);
    }

    const land = hills(theme, theme.puffy);
    land.style.height = `${landH}px`;
    el.append(land);

    if (theme.deco) {
      const n = Math.max(4, Math.round(window.innerWidth / 160));
      for (let i = 0; i < n; i++) {
        const d = document.createElement('div');
        d.className = 'deco';
        d.textContent = pick(theme.deco);
        d.style.left = `${((i + rand(0.1, 0.9)) / n) * 100}%`;
        d.style.bottom = `${rand(2, landH * 0.22)}px`;
        d.style.fontSize = `${Math.round(size * rand(0.22, 0.34))}px`;
        el.append(d);
      }
    }

    stage.prepend(el); // first child, so every bean and effect draws on top
    scenery = el;
  }

  // ---------------------------------------------------------------- ropes
  // One rope hangs near each side of the screen. Beans climb them now and then;
  // a fast swipe across a rope cuts it, and whoever is on it falls.
  const ROPE_INSET = 50; // px from the screen edge (≥ half the biggest bean, so it can stand under it)
  let ropes = [];

  function syncRopes() {
    if (!settings.ropes) {
      for (const r of ropes) {
        if (r.climber) r.climber.fallOffRope('My rope!');
        r.el.remove();
      }
      ropes = [];
      return;
    }
    if (ropes.length) return;
    for (const side of [-1, 1]) {
      const el = document.createElement('div');
      el.className = 'rope';
      el.style.left = side < 0 ? `${ROPE_INSET}px` : `calc(100% - ${ROPE_INSET}px)`;
      stage.insertBefore(el, scenery ? scenery.nextSibling : stage.firstChild); // behind the beans
      ropes.push({ side, el, cut: false, climber: null, x: () => (side < 0 ? ROPE_INSET : innerWidth - ROPE_INSET) });
    }
  }

  // yc: where the swipe crossed the rope, in client (top-down) pixels
  function cutRope(rope, yc) {
    if (rope.cut || !stage) return;
    rope.cut = true;
    const rx = rope.x();
    const len = Math.max(8, yc);
    popText('SNIP!', rx - 24, innerHeight - yc + 10, '#9EE7FF');

    // the bottom piece drops and crumples onto the ground
    const piece = document.createElement('div');
    piece.className = 'rope fallen';
    Object.assign(piece.style, { left: `${rx}px`, top: `${len}px`, height: `${innerHeight - len}px`, transformOrigin: '50% 100%' });
    stage.insertBefore(piece, rope.el.nextSibling);
    piece.animate(
      [{ transform: 'none', opacity: 1 }, { transform: `scaleY(.04) rotate(${rope.side * 4}deg)`, opacity: 1, offset: 0.7 }, { transform: 'scaleY(.04)', opacity: 0 }],
      { duration: 1100, easing: 'ease-in', fill: 'forwards' },
    ).finished.then(() => piece.remove());

    // the top piece swings
    rope.el.style.height = `${len}px`;
    rope.el.animate(
      [10, -7, 5, -3, 1.5, 0].map((a) => ({ transform: `rotate(${a * rope.side}deg)` })),
      { duration: 1600, easing: 'ease-out' },
    );

    const c = rope.climber;
    if (c && c.state === 'climb') c.fallOffRope();
    else if (c) { c.offRope(); c.state = 'walk'; c.say('Aw, my rope!', 1200); } // was still walking over

    // a fresh rope lowers back down after a while
    setTimeout(() => {
      if (!ropes.includes(rope)) return;
      rope.el.animate([{ height: `${len}px` }, { height: `${innerHeight}px` }], { duration: 1400, easing: 'ease-out' })
        .finished.then(() => {
          rope.el.style.height = '';
          rope.cut = false;
        });
    }, rand(4000, 7000));
  }

  // ---------------------------------------------------------------- manager
  const isActive = () => settings.enabled && !(settings.disabledSites || []).includes(HOST);

  function sync() {
    if (!isActive()) {
      for (const c of [...critters]) c.destroy();
      unmount();
      return;
    }
    mount();
    renderScenery();
    syncRopes();

    // size changed: rebuild everyone who isn't mid-accident
    for (const c of [...critters]) if (c.size !== settings.size && !c.busy) c.destroy();

    const living = [...critters].filter((c) => !c.dying);
    const want = clamp(settings.count | 0, LIMITS.count[0], Math.min(LIMITS.count[1], CAST.length));

    let extra = living.length - want;
    for (const c of living) {
      if (extra <= 0) break;
      if (!c.busy) { c.destroy(); extra--; }
    }

    const used = new Set([...critters].map((c) => c.cast.id));
    let missing = want - [...critters].filter((c) => !c.dying).length;
    let i = 0;
    while (missing-- > 0) {
      const free = CAST.filter((p) => !used.has(p.id));
      const cast = pick(free.length ? free : CAST);
      used.add(cast.id);
      critters.add(new Critter(cast, i++));
    }
  }

  function chaos() {
    let delay = 0;
    for (const c of critters) {
      if (c.busy || !c.onScreen) continue;
      setTimeout(() => c.mishap(), delay);
      delay += 350;
    }
  }

  function toss() {
    for (const c of critters) {
      if (c.busy || c.dying || c.drag || !c.onScreen) continue;
      c.el.classList.remove('waving');
      c.el.classList.add('scared');
      c.jump(rand(1150, 1500), rand(-260, 260));
      c.say(pick(['Wheee!', 'Why am I flying?!', 'Not again!', 'Aaaah!']), 1100);
    }
  }

  // ---------------------------------------------------------------- slicing
  // Hold the mouse button and swipe fast across a bean to slice it in two.
  // Listens passively on the window, so the page underneath keeps working.
  const SLICE_SPEED = 900; // px/s needed for a swipe to cut
  let blade = null;

  function slashTrail(x0, y0, x1, y1) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 2) return;
    const d = document.createElement('div');
    d.className = 'slash';
    d.style.width = `${len + 4}px`;
    const rot = `translate(${x0}px, ${y0}px) rotate(${Math.atan2(y1 - y0, x1 - x0)}rad)`;
    stage.append(d);
    d.animate(
      [{ transform: `${rot} scaleY(1)`, opacity: 1 }, { transform: `${rot} scaleY(.2)`, opacity: 0 }],
      { duration: 240, easing: 'ease-out', fill: 'forwards' },
    ).finished.then(() => d.remove());
  }

  // does segment (x0,y0)-(x1,y1) cross the box? (Liang–Barsky)
  function crosses(x0, y0, x1, y1, L, T, R, B) {
    let t0 = 0;
    let t1 = 1;
    const dx = x1 - x0;
    const dy = y1 - y0;
    for (const [p, q] of [[-dx, x0 - L], [dx, R - x0], [-dy, y0 - T], [dy, B - y0]]) {
      if (p === 0) { if (q < 0) return false; continue; }
      const r = q / p;
      if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
    }
    return true;
  }

  function onBladeDown(e) {
    blade = null;
    if (!stage || !(settings.slice || settings.ropes) || e.button !== 0) return;
    if (root && e.composedPath().includes(root)) return; // grabbed a bean: that's a drag, not a swipe
    blade = { x: e.clientX, y: e.clientY, t: performance.now(), combo: 0, hit: new Set() };
  }

  function onBladeMove(e) {
    if (!blade || !stage || !(e.buttons & 1)) { blade = null; return; }
    const now = performance.now();
    const { x: x0, y: y0 } = blade;
    const x1 = e.clientX;
    const y1 = e.clientY;
    const dt = Math.max(1, now - blade.t) / 1000;
    const speed = Math.hypot(x1 - x0, y1 - y0) / dt;
    blade.x = x1; blade.y = y1; blade.t = now;
    if (speed < SLICE_SPEED) return;
    slashTrail(x0, y0, x1, y1);

    for (const rope of ropes) {
      const rx = rope.x();
      if (rope.cut || x0 === x1 || (x0 - rx) * (x1 - rx) > 0) continue;
      const yc = y0 + ((y1 - y0) * (rx - x0)) / (x1 - x0);
      if (yc > 0 && yc < innerHeight - 4) cutRope(rope, yc);
    }
    if (!settings.slice) return;

    for (const c of [...critters]) {
      if (c.busy || c.dying || c.drag || blade.hit.has(c)) continue;
      const B = innerHeight - c.y;
      const T = B - c.h;
      const pad = c.w * 0.15; // the bean doesn't fill its whole box
      if (!crosses(x0, y0, x1, y1, c.x + pad, T + pad, c.x + c.w - pad, B - c.h * 0.05)) continue;
      blade.hit.add(c);
      blade.combo++;
      c.sliceAngle = Math.atan2(y1 - y0, x1 - x0);
      c.sliceSpeed = speed;
      c.runGag(GAGS.slice);
      if (blade.combo > 1) popText(`${blade.combo}x COMBO!`, x1 - 40, innerHeight - y1 + 20, '#FFD23F');
    }
  }

  function onBladeUp() { blade = null; }

  addEventListener('pointerdown', onBladeDown, { capture: true, passive: true });
  addEventListener('pointermove', onBladeMove, { capture: true, passive: true });
  addEventListener('pointerup', onBladeUp, { capture: true, passive: true });
  addEventListener('pointercancel', onBladeUp, { capture: true, passive: true });

  globalThis.__oopsyChaos = chaos;
  // test hook for store-src/harness.html (content scripts run in an isolated world, so pages can't see it)
  globalThis.__oopsyGag = (name) => { for (const c of critters) if (!c.busy && c.onScreen) return c.mishap(name); };
  globalThis.__oopsyClimb = () => { for (const c of critters) if (!c.busy && c.onScreen && c.state === 'walk' && c.goClimb()) return true; return false; };
  globalThis.__oopsyBeans = () => [...critters].map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h, busy: c.busy, state: c.state }));
  globalThis.__oopsyToss = toss; // used by the extension's own playground page

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg?.type === 'oopsy:ping') reply({ ok: true, active: isActive(), beans: critters.size });
    if (msg?.type === 'oopsy:chaos') { chaos(); reply({ ok: true }); }
    if (msg?.type === 'oopsy:toss') { toss(); reply({ ok: true }); }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    for (const [k, { newValue }] of Object.entries(changes)) settings[k] = newValue ?? DEFAULTS[k];
    normalize(settings);
    sync();
  });

  chrome.storage.sync.get(DEFAULTS).then((s) => {
    settings = normalize({ ...DEFAULTS, ...s });
    sync();
  });
})();
