/*
 * Oopsy Beans — original character art.
 * Everything is built with createElementNS (no innerHTML), so it works on
 * pages that enforce Trusted Types or strict CSP.
 */
(() => {
  if (globalThis.OopsyCast) return;

  const NS = 'http://www.w3.org/2000/svg';
  const INK = '#2B2233';

  function s(tag, attrs = {}, kids = []) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    for (const kid of kids) if (kid) el.appendChild(kid);
    return el;
  }

  const CAST = [
    { id: 'pip', name: 'Pip', color: '#FF8A3D', dark: '#C95F1A', accessory: 'sprout',
      bio: 'Thinks every banana peel is a skateboard.' },
    { id: 'gloop', name: 'Gloop', color: '#2EC4B6', dark: '#168F84', accessory: 'antenna',
      bio: 'Picks up radio signals. Ignores warning signs.' },
    { id: 'mabel', name: 'Mabel', color: '#FF6FA8', dark: '#C94479', accessory: 'bow',
      bio: 'Has never met a red button she didn’t press.' },
    { id: 'thud', name: 'Thud', color: '#8E6CEF', dark: '#5E3FC2', accessory: 'brow',
      bio: 'Named after the sound he makes. Often.' },
    { id: 'noodle', name: 'Noodle', color: '#FFD23F', dark: '#C99A0E', accessory: 'glasses', signature: 'cliff',
      bio: 'Reads every manual. Follows none of them.' },
    { id: 'bix', name: 'Bix', color: '#5BD16B', dark: '#2E9A3E', accessory: 'cap',
      bio: 'Cap on backwards, life on fast-forward.' },
    { id: 'ziggy', name: 'Ziggy', color: '#4DA8FF', dark: '#2471C9', accessory: 'cap',
      bio: 'Jumps first. Looks never.' },
    { id: 'rosie', name: 'Rosie', color: '#F2545B', dark: '#B8303A', accessory: 'bow',
      bio: 'Believes every ladder leads somewhere fun.' },
    { id: 'moss', name: 'Moss', color: '#9AAE3C', dark: '#6A7D1C', accessory: 'sprout',
      bio: 'Waters plants. Forgets to look up at them.' },
    { id: 'pudge', name: 'Pudge', color: '#C98A5B', dark: '#93603A', accessory: 'brow',
      bio: 'Frowns at danger. Then walks right into it.' },
    { id: 'indi', name: 'Indi', color: '#5C6BC0', dark: '#3949AB', accessory: 'antenna',
      bio: 'Tuned in to everything except common sense.' },
    { id: 'marsh', name: 'Marsh', color: '#F3E9D2', dark: '#C4B08A', accessory: 'glasses',
      bio: 'Has a plan for everything. The plans are bad.' },
    { id: 'fizz', name: 'Fizz', color: '#C9A7F5', dark: '#9670D1', accessory: 'bow',
      bio: 'Shakes every soda before opening it.' },
    { id: 'peach', name: 'Peach', color: '#FFB88C', dark: '#D98A55', accessory: 'sprout',
      bio: 'Naps in the middle of the road. Comfiest spot!' },
    { id: 'slate', name: 'Slate', color: '#8A9BB0', dark: '#5E6F85', accessory: 'brow',
      bio: 'Very serious. Very, very clumsy.' },
    { id: 'mint', name: 'Mint', color: '#8EE6C9', dark: '#4DB894', accessory: 'cap',
      bio: 'Fresh ideas. Terrible ones, but fresh.' },
    { id: 'cocoa', name: 'Cocoa', color: '#9A6A45', dark: '#5E3E26', accessory: 'antenna',
      bio: 'Hears danger coming. Walks toward it to say hi.' },
    { id: 'zest', name: 'Zest', color: '#C6E04A', dark: '#8FA81A', accessory: 'glasses',
      bio: 'Read about gravity once. Didn’t believe it.' },
    { id: 'berry', name: 'Berry', color: '#D6336C', dark: '#9C1C4B', accessory: 'sprout',
      bio: 'Grows a little braver after every oopsy.' },
    { id: 'frost', name: 'Frost', color: '#BFE6FF', dark: '#7FB5DB', accessory: 'antenna',
      bio: 'Chill about everything, including cliffs.' },
  ];

  const round = { 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };

  function accessoryBack(c) {
    if (c.accessory !== 'cap') return null;
    return s('g', { class: 'acc' }, [
      s('path', { d: 'M23 37 Q23 12 50 12 Q77 12 77 37 Z', fill: '#E63946', stroke: INK, 'stroke-width': 2.5, ...round }),
      s('path', { d: 'M60 35 Q80 31 95 37 L93 42 Q78 38 60 40 Z', fill: '#C1121F', stroke: INK, 'stroke-width': 2.5, ...round }),
      s('circle', { cx: 50, cy: 13, r: 3, fill: '#C1121F' }),
    ]);
  }

  function accessoryFront(c) {
    switch (c.accessory) {
      case 'sprout':
        return s('g', { class: 'acc' }, [
          s('path', { d: 'M50 20 Q49 11 52 4', stroke: '#3E9B3A', 'stroke-width': 3, fill: 'none', ...round }),
          s('ellipse', { cx: 44, cy: 8, rx: 7, ry: 3.8, fill: '#5CC556', transform: 'rotate(-25 44 8)' }),
          s('ellipse', { cx: 59, cy: 5, rx: 7, ry: 3.8, fill: '#5CC556', transform: 'rotate(20 59 5)' }),
        ]);
      case 'antenna':
        return s('g', { class: 'acc' }, [
          s('path', { d: 'M52 20 L60 4', stroke: c.dark, 'stroke-width': 3, fill: 'none', ...round }),
          s('circle', { cx: 60, cy: 4, r: 4.5, fill: '#FF4D6D', stroke: INK, 'stroke-width': 1.5 }),
        ]);
      case 'bow':
        return s('g', { class: 'acc', transform: 'translate(33 22) rotate(-15)' }, [
          s('path', { d: 'M0 0 L-12 -8 L-12 8 Z', fill: '#FF2E63', stroke: INK, 'stroke-width': 1.8, ...round }),
          s('path', { d: 'M0 0 L12 -8 L12 8 Z', fill: '#FF2E63', stroke: INK, 'stroke-width': 1.8, ...round }),
          s('circle', { r: 3.6, fill: '#FF2E63', stroke: INK, 'stroke-width': 1.8 }),
        ]);
      case 'brow':
        return s('path', { class: 'acc', d: 'M30 33 Q51 25 72 33', stroke: INK, 'stroke-width': 5, fill: 'none', ...round });
      case 'glasses':
        return s('g', { class: 'acc', fill: 'none', stroke: INK, 'stroke-width': 2.5, ...round }, [
          s('circle', { cx: 40, cy: 48, r: 11.5 }),
          s('circle', { cx: 63, cy: 48, r: 11.5 }),
          s('path', { d: 'M28.5 46 L23 43' }),
          s('path', { d: 'M74.5 46 L79 43' }),
        ]);
      default:
        return null;
    }
  }

  /** Full-body bean. Parts carry classes so CSS can animate / swap them. */
  function buildBean(c) {
    const eyeWhite = (cx) => s('ellipse', { cx, cy: 48, rx: 8.5, ry: 10.5, fill: '#fff', stroke: INK, 'stroke-width': 2 });
    const pupil = (cx) => s('circle', { class: 'pupil', cx, cy: 50, r: 4.3, fill: INK });
    const xEye = (cx) => s('path', {
      d: `M${cx - 6} 42 L${cx + 6} 54 M${cx + 6} 42 L${cx - 6} 54`,
      stroke: INK, 'stroke-width': 3.2, fill: 'none', ...round,
    });

    return s('svg', { viewBox: '0 0 100 130', class: 'bean-svg', 'aria-hidden': 'true' }, [
      s('ellipse', { class: 'shadow', cx: 50, cy: 125, rx: 25, ry: 3.5, fill: 'rgba(0,0,0,.18)' }),
      s('g', { class: 'legs' }, [
        s('rect', { class: 'leg leg-l', x: 35, y: 100, width: 10, height: 23, rx: 5, fill: c.dark }),
        s('rect', { class: 'leg leg-r', x: 55, y: 100, width: 10, height: 23, rx: 5, fill: c.dark }),
      ]),
      s('path', { class: 'arm arm-back', d: 'M27 63 Q15 69 13 81', stroke: c.dark, 'stroke-width': 7, fill: 'none', ...round }),
      s('rect', { class: 'torso', x: 22, y: 18, width: 56, height: 90, rx: 28, fill: c.color, stroke: c.dark, 'stroke-width': 3 }),
      s('ellipse', { class: 'shine', cx: 36, cy: 36, rx: 5.5, ry: 11, fill: '#fff', opacity: 0.35 }),
      accessoryBack(c),
      s('g', { class: 'open-eyes' }, [eyeWhite(40), eyeWhite(62), pupil(42), pupil(64)]),
      s('g', { class: 'ko-eyes' }, [xEye(40), xEye(62)]),
      s('circle', { class: 'cheek', cx: 32, cy: 64, r: 4.5, fill: '#FF5C8A', opacity: 0.45 }),
      s('circle', { class: 'cheek', cx: 70, cy: 64, r: 4.5, fill: '#FF5C8A', opacity: 0.45 }),
      s('path', { class: 'mouth-smile', d: 'M42 67 Q51 76 60 67', stroke: INK, 'stroke-width': 3, fill: 'none', ...round }),
      s('ellipse', { class: 'mouth-o', cx: 51, cy: 71, rx: 4.5, ry: 6, fill: INK }),
      s('path', { class: 'mouth-ko', d: 'M42 73 Q46 68 51 72 Q56 76 60 70', stroke: INK, 'stroke-width': 3, fill: 'none', ...round }),
      accessoryFront(c),
      s('path', { class: 'arm arm-front', d: 'M73 63 Q85 69 87 81', stroke: c.dark, 'stroke-width': 7, fill: 'none', ...round }),
    ]);
  }

  function buildGhost(c) {
    return s('svg', { viewBox: '0 0 100 120', class: 'ghost-svg', 'aria-hidden': 'true' }, [
      s('ellipse', { cx: 50, cy: 11, rx: 19, ry: 5.5, fill: 'none', stroke: '#FFC300', 'stroke-width': 3.5 }),
      s('path', {
        d: 'M22 62 Q22 22 50 22 Q78 22 78 62 L78 106 L69 98 L60 106 L50 98 L40 106 L31 98 L22 106 Z',
        fill: '#fff', stroke: c.color, 'stroke-width': 3.5, ...round,
      }),
      s('path', { d: 'M22 60 Q10 58 8 46', stroke: c.color, 'stroke-width': 3.5, fill: 'none', ...round }),
      s('path', { d: 'M78 60 Q90 58 92 46', stroke: c.color, 'stroke-width': 3.5, fill: 'none', ...round }),
      s('path', { d: 'M36 56 Q41 51 46 56', stroke: INK, 'stroke-width': 3, fill: 'none', ...round }),
      s('path', { d: 'M54 56 Q59 51 64 56', stroke: INK, 'stroke-width': 3, fill: 'none', ...round }),
      s('path', { d: 'M43 70 Q50 76 57 70', stroke: INK, 'stroke-width': 3, fill: 'none', ...round }),
    ]);
  }

  const PROPS = {
    banana: () => s('svg', { viewBox: '0 0 60 30', 'aria-hidden': 'true' }, [
      s('path', { d: 'M30 26 Q12 28 3 17 Q18 18 27 13 Z', fill: '#FFE135', stroke: '#9C7A06', 'stroke-width': 2, ...round }),
      s('path', { d: 'M30 26 Q48 28 57 17 Q42 18 33 13 Z', fill: '#FFE135', stroke: '#9C7A06', 'stroke-width': 2, ...round }),
      s('path', { d: 'M25 26 Q30 3 35 26 Z', fill: '#FFF07A', stroke: '#9C7A06', 'stroke-width': 2, ...round }),
      s('circle', { cx: 30, cy: 7, r: 2.5, fill: '#5C3D11' }),
    ]),
    pot: () => s('svg', { viewBox: '0 0 60 70', 'aria-hidden': 'true' }, [
      s('path', { d: 'M30 28 Q28 14 30 6', stroke: '#3E9B3A', 'stroke-width': 3, fill: 'none', ...round }),
      s('ellipse', { cx: 22, cy: 18, rx: 8, ry: 4, fill: '#5CC556', transform: 'rotate(-30 22 18)' }),
      s('ellipse', { cx: 38, cy: 15, rx: 8, ry: 4, fill: '#5CC556', transform: 'rotate(25 38 15)' }),
      s('circle', { cx: 30, cy: 6, r: 6, fill: '#FF4D6D', stroke: INK, 'stroke-width': 1.5 }),
      s('circle', { cx: 30, cy: 6, r: 2.2, fill: '#FFD23F' }),
      s('path', { d: 'M9 34 L51 34 L45 67 L15 67 Z', fill: '#D2693C', stroke: INK, 'stroke-width': 2.5, ...round }),
      s('rect', { x: 4, y: 26, width: 52, height: 10, rx: 3, fill: '#E07A4B', stroke: INK, 'stroke-width': 2.5 }),
    ]),
    button: () => s('svg', { viewBox: '0 0 60 44', 'aria-hidden': 'true' }, [
      s('rect', { x: 4, y: 26, width: 52, height: 16, rx: 5, fill: '#4A4458', stroke: INK, 'stroke-width': 2.5 }),
      s('g', { class: 'btn-top' }, [
        s('rect', { x: 14, y: 16, width: 32, height: 14, fill: '#B5172F' }),
        s('ellipse', { cx: 30, cy: 30, rx: 16, ry: 6, fill: '#B5172F', stroke: INK, 'stroke-width': 2.5 }),
        s('ellipse', { cx: 30, cy: 16, rx: 16, ry: 7, fill: '#E63946', stroke: INK, 'stroke-width': 2.5 }),
        s('ellipse', { cx: 24, cy: 14, rx: 5, ry: 2, fill: '#fff', opacity: 0.5 }),
      ]),
    ]),
    balloon: () => s('svg', { viewBox: '0 0 40 100', 'aria-hidden': 'true' }, [
      s('path', { d: 'M20 42 Q14 55 22 68 Q28 80 20 100', stroke: INK, 'stroke-width': 1.5, fill: 'none' }),
      s('ellipse', { cx: 20, cy: 21, rx: 17, ry: 20, fill: '#FF4D6D', stroke: INK, 'stroke-width': 2 }),
      s('path', { d: 'M16 44 L20 40 L24 44 Z', fill: '#FF4D6D', stroke: INK, 'stroke-width': 1.5, ...round }),
      s('ellipse', { cx: 13, cy: 13, rx: 4, ry: 6, fill: '#fff', opacity: 0.5 }),
    ]),
    star: () => s('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }, [
      s('path', {
        d: 'M10 1 L12.6 7 L19 7.4 L14 11.6 L15.6 18 L10 14.4 L4.4 18 L6 11.6 L1 7.4 L7.4 7 Z',
        fill: '#FFD23F', stroke: INK, 'stroke-width': 1.3, ...round,
      }),
    ]),
    anvil: () => s('svg', { viewBox: '0 0 80 56', 'aria-hidden': 'true' }, [
      s('path', {
        d: 'M4 4 L60 4 Q76 4 78 12 Q66 14 60 18 L54 22 L54 34 L66 44 L66 52 L14 52 L14 44 L26 34 L26 22 Q12 20 4 12 Z',
        fill: '#5A6270', stroke: INK, 'stroke-width': 2.5, ...round,
      }),
      s('path', { d: 'M9 8 L56 8', stroke: '#fff', 'stroke-width': 2.5, opacity: 0.35, ...round }),
      s('path', { d: 'M18 47 L62 47', stroke: INK, 'stroke-width': 1.5, opacity: 0.4, ...round }),
    ]),
    rake: () => s('svg', { viewBox: '0 0 100 16', 'aria-hidden': 'true' }, [
      s('rect', { x: 6, y: 9, width: 93, height: 4, rx: 2, fill: '#B07A3F', stroke: INK, 'stroke-width': 1.2 }),
      s('path', { d: 'M2.5 10 L2.5 2 M5.5 10 L5.5 2 M8.5 10 L8.5 2', stroke: '#8A94A3', 'stroke-width': 1.8, fill: 'none', ...round }),
      s('rect', { x: 1, y: 8, width: 10, height: 6, rx: 1.5, fill: '#8A94A3', stroke: INK, 'stroke-width': 1.2 }),
    ]),
    book: () => s('svg', { viewBox: '0 0 40 26', 'aria-hidden': 'true' }, [
      s('path', { d: 'M2 5 Q11 1 20 5 Q29 1 38 5 L38 24 Q29 20 20 24 Q11 20 2 24 Z', fill: '#3A7BD5', stroke: INK, 'stroke-width': 1.8, ...round }),
      s('path', { d: 'M4 5.5 Q12 2.5 20 6 L20 22 Q12 19 4 22 Z', fill: '#FFF8E7', stroke: INK, 'stroke-width': 1, ...round }),
      s('path', { d: 'M36 5.5 Q28 2.5 20 6 L20 22 Q28 19 36 22 Z', fill: '#FFF8E7', stroke: INK, 'stroke-width': 1, ...round }),
      s('path', { d: 'M8 9 L16 8.5 M8 12 L16 11.5 M8 15 L14 14.5 M24 8.5 L32 9 M24 11.5 L32 12 M24 14.5 L30 15', stroke: '#9A93A6', 'stroke-width': 1, ...round }),
    ]),
    puff: () => s('svg', { viewBox: '0 0 40 30', 'aria-hidden': 'true' }, [
      s('circle', { cx: 12, cy: 18, r: 9, fill: '#8C8796' }),
      s('circle', { cx: 24, cy: 12, r: 11, fill: '#A29DAB' }),
      s('circle', { cx: 30, cy: 20, r: 8, fill: '#8C8796' }),
    ]),
  };

  function buildProp(name) {
    return PROPS[name]();
  }

  globalThis.OopsyCast = { CAST, buildBean, buildGhost, buildProp };
})();
