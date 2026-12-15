import configs from '../../data/writing/stories.json';
import data from '../../data/writing/pass-shoot-carry.json';
import { text, line, bar, bars, svg } from './primitives';
import { composeScene } from './stage';
import type { MarkState } from './types';
const config = configs['pass-shoot-carry'];

// One held-out StatsBomb 360 frame (results/figures/final_moment_1.png in the project
// repository). Pitch coordinates are StatsBomb's: 120 x 80, attacking to x = 120, y down.
const moment = data.moment;
const colour = { you: '#f2b630', mate: '#3ba9e0', opp: '#e0525b' };
type Projection = {
  s: number;
  p: (x: number, y: number) => [number, number];
};
// A crop of the attacking end (x 84-120, y 12-68) that holds every visible player.
// 'options' moves it aside for the value panel.
const crop = { x0: 84, x1: 120, y0: 12, y1: 68 };
function projection(id: string, m: boolean): Projection {
  const centred = id === 'moment';
  const [s, left, top] = m
    ? centred
      ? [6.4, 75, 55]
      : [5, 100, 40]
    : centred
      ? [10, 270, 55]
      : [10, 50, 55];
  return {
    s,
    p: (x, y) => [left + (x - crop.x0) * s, top + (y - crop.y0) * s],
  };
}

export function passShootCarryState(id: string, m = false): MarkState[] {
  const { p } = projection(id, m);
  const shown = id === 'moment' || id === 'options';
  const players = moment.players.map((pl, i) => {
    const [x, y] = p(pl.x, pl.y);
    return {
      id: 'player-' + i,
      x,
      y,
      r: m ? 6 : 9,
      fill: pl.mate ? colour.mate : colour.opp,
      opacity: shown ? 1 : 0,
    };
  });
  const [bx, by] = p(moment.ball[0], moment.ball[1]);
  return [
    ...players,
    {
      id: 'on-ball',
      x: bx,
      y: by,
      r: m ? 8 : 12,
      fill: colour.you,
      opacity: shown ? 1 : 0,
    },
  ];
}

function field(id: string, m: boolean, key = '') {
  const { s, p } = projection(id, m);
  const [x, y] = p(crop.x0, crop.y0);
  const w = (crop.x1 - crop.x0) * s,
    h = (crop.y1 - crop.y0) * s;
  const [bx, by] = p(102, 18),
    [sx, sy] = p(114, 30),
    [gx, gy] = p(120, 36),
    [px, py] = p(108, 40),
    [, a1] = p(102, 32),
    [, a2] = p(102, 48);
  const clip = `psc-clip-${key || (m ? 'm' : 'd')}-${id}`;
  const cam = moment.camera.map((c) => p(c[0], c[1]).join(',')).join(' ');
  return (
    `<clipPath id="${clip}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>` +
    `<polygon points="${cam}" fill="var(--muted)" fill-opacity="0.13" clip-path="url(#${clip})"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="v-grid" fill="none"/>` +
    `<g class="v-pitch">` +
    line(x + w, y, x + w, y + h, 'v-pitch-line') +
    `<rect x="${bx}" y="${by}" width="${18 * s}" height="${44 * s}"/>` +
    `<rect x="${sx}" y="${sy}" width="${6 * s}" height="${20 * s}"/>` +
    `<rect x="${gx}" y="${gy}" width="${2 * s}" height="${8 * s}"/>` +
    `<path d="M${bx},${a1} A${10 * s},${10 * s} 0 0 0 ${bx},${a2}"/></g>` +
    `<circle cx="${px}" cy="${py}" r="2.5" fill="var(--border)"/>` +
    text(x, y - 14, 'Attacking →', 'v-small')
  );
}

// The real pass (start to end of the event) and the shot as a wedge to the posts.
// Carry has no direction in the data, so it appears only in the value panel.
function choices(m: boolean) {
  const { p } = projection('options', m);
  const [bx, by] = p(moment.ball[0], moment.ball[1]);
  const [ex, ey] = p(moment.end[0], moment.end[1]);
  const [t1x, t1y] = p(120, 36),
    [t2x, t2y] = p(120, 44);
  const d = Math.hypot(ex - bx, ey - by),
    ux = (ex - bx) / d,
    uy = (ey - by) / d,
    head = m ? 7 : 11;
  const hx = ex - ux * head,
    hy = ey - uy * head;
  return (
    `<polygon points="${bx},${by} ${t1x},${t1y} ${t2x},${t2y}" fill="${colour.you}" fill-opacity="0.3"/>` +
    `<line x1="${bx}" y1="${by}" x2="${hx}" y2="${hy}" stroke="var(--text)" stroke-width="${m ? 2 : 3}"/>` +
    `<polygon points="${ex},${ey} ${hx - uy * head * 0.55},${hy + ux * head * 0.55} ${hx + uy * head * 0.55},${hy - ux * head * 0.55}" fill="var(--text)"/>`
  );
}

function valuePanel(m: boolean) {
  const rows = [
    ['shoot', 'Shoot', 'model'],
    ['pass', 'Pass', 'player'],
    ['carry', 'Carry', ''],
  ] as const;
  const max = 0.07;
  if (m) {
    return (
      text(20, 350, 'Value of each option (xG)', 'v-small') +
      rows
        .map(([k, label], i) => {
          const y = 380 + i * 30;
          return (
            text(20, y + 6, label, 'v-label') +
            bar(100, y - 6, (190 * moment.q[k]) / max, 14) +
            text(360, y + 6, moment.q[k].toFixed(3), 'v-strong', 'end')
          );
        })
        .join('') +
      text(
        20,
        472,
        `Player: pass · model: shoot, +${moment.gap.toFixed(3)} xG`,
        'v-small',
      )
    );
  }
  const x = 530;
  return (
    text(x, 110, "Model's value of each option", 'v-label') +
    text(x, 138, 'expected goals, rest of the possession', 'v-small') +
    rows
      .map(([k, label, tag], i) => {
        const y = 205 + i * 95;
        return (
          text(x, y, label, 'v-strong') +
          (tag
            ? text(x + 90, y, tag === 'model' ? 'model ✓' : 'player', 'v-small')
            : '') +
          bar(x, y + 16, (270 * moment.q[k]) / max, 14) +
          text(880, y + 30, moment.q[k].toFixed(3), 'v-strong', 'end')
        );
      })
      .join('') +
    text(x, 520, 'The player passed.', 'v-label') +
    text(
      x,
      550,
      `Model prefers the shot: +${moment.gap.toFixed(3)} xG.`,
      'v-label',
    ) +
    text(x, 590, 'All three options were judged here.', 'v-small')
  );
}

// Several short lines, one under another (phones need shorter lines than desktop).
const lines = (x: number, y: number, rows: string[], cls: string, gap = 24) =>
  rows.map((r, i) => text(x, y + i * gap, r, cls)).join('');

function flow(m: boolean) {
  const steps = [
    ['State', 'the event plus the 360 frame'],
    ['Action', 'pass, carry or shoot'],
    ['Reward', "xG of the possession's shot"],
    ['Value', 'FQE and IQL learn Q(s, a)'],
  ];
  const x = m ? 30 : 150,
    top = m ? 120 : 180,
    gap = m ? 85 : 105;
  return (
    text(
      m ? 20 : 90,
      m ? 50 : 90,
      `${data.scale.moments.toLocaleString('en-US')} moments`,
      'v-strong',
    ) +
    text(
      m ? 20 : 90,
      m ? 78 : 122,
      m
        ? `${data.scale.matches} matches · 3 tournaments + Bundesliga`
        : `${data.scale.matches} matches · 3 tournaments and a Bundesliga season`,
      'v-small',
    ) +
    steps
      .map(([title, detail], i) => {
        const y = top + i * gap;
        return (
          (i ? line(x, y - gap + 14, x, y - 14) : '') +
          `<circle cx="${x}" cy="${y}" r="${m ? 7 : 9}" class="v-node"/>` +
          text(x + (m ? 22 : 30), y + 7, title, 'v-strong') +
          text(x + (m ? 22 : 30), y + (m ? 34 : 38), detail, 'v-label')
        );
      })
      .join('')
  );
}

function reviewBars(m: boolean) {
  const w = m ? 380 : 900,
    x = m ? 20 : 65,
    y = m ? 70 : 120,
    gap = m ? 70 : 85,
    bw = w - x - (m ? 85 : 120);
  const rows = data.review;
  return (
    bars(
      rows.map((r) => ({ label: r.label, value: r.value })),
      100,
      w,
      m,
      '%',
    ) +
    rows
      .map((r, i) =>
        line(
          x + (bw * r.ci[0]) / 100,
          y + i * gap + 22,
          x + (bw * r.ci[1]) / 100,
          y + i * gap + 22,
          'v-measure',
        ),
      )
      .join('') +
    (m
      ? lines(
          x,
          395,
          [
            'Dashed: 95% interval.',
            '50 moments, so the intervals overlap:',
            'a hint, not a finding.',
          ],
          'v-small',
        )
      : lines(
          x,
          500,
          [
            'Dashed: 95% interval. 50 moments,',
            'so the intervals overlap: a hint, not a finding.',
          ],
          'v-label',
          30,
        ))
  );
}

function verdict(m: boolean) {
  const v = data.verdicts;
  const rows: [string, string[]][] = [
    [v.sound_all + '%', ['of all test moments: sound']],
    [v.sound_final_third + '%', ['in the final third']],
    [
      v.shots_pass_instead.IQL + '%',
      m
        ? ['of final-third shots:', 'the model would pass']
        : ['of final-third shots: the model would pass'],
    ],
  ];
  const big = (x: number, y: number, value: string) =>
    `<text x="${x}" y="${y}" class="v-strong" style="font-size:${m ? 44 : 64}px">${value}</text>`;
  return (
    rows
      .map(([value, lines], i) => {
        const y = (m ? 95 : 170) + i * (m ? 120 : 150);
        return (
          big(m ? 20 : 90, y, value) +
          lines
            .map((l, j) =>
              text(
                m ? 20 : 330,
                m ? y + 34 + j * 26 : y - 18 + j * 30,
                l,
                'v-label',
              ),
            )
            .join('')
        );
      })
      .join('') +
    text(
      m ? 20 : 330,
      m ? 420 : 478,
      `XGBoost ${v.shots_pass_instead.BL3}%, FQE ${v.shots_pass_instead.FQE}%`,
      'v-small',
    ) +
    text(
      m ? 20 : 90,
      m ? 460 : 600,
      'Sound: no judged option is 0.01 xG better.',
      'v-small',
    )
  );
}

const overlays: Record<string, (m: boolean) => string> = {
  moment: (m) =>
    field('moment', m) +
    text(
      m ? 20 : 270,
      m ? 445 : 645,
      `${moment.competition} · minute ${moment.minute} · held-out match`,
      'v-small',
    ),
  options: (m) => field('options', m) + choices(m) + valuePanel(m),
  learn: (m) => flow(m),
  support: (m) =>
    text(m ? 20 : 65, m ? 30 : 60, 'Final third, test split', 'v-small') +
    bars(data.support_final_third, 100, m ? 380 : 900, m, '%') +
    (m
      ? lines(
          20,
          395,
          [
            `A shot can be judged in only ${data.verdicts.shoot_judged_all}%`,
            'of all moments: players shoot where',
            'shooting is normal.',
          ],
          'v-small',
        )
      : lines(
          65,
          480,
          [
            `A shot can be judged in only ${data.verdicts.shoot_judged_all}%`,
            'of all moments: players shoot where shooting is normal.',
          ],
          'v-label',
          30,
        )),
  test: (m) =>
    bars(data.test_mse_x1000, 4.5, m ? 380 : 900, m) +
    (m
      ? lines(
          20,
          425,
          ['FQE vs XGBoost: +0.000007', '[−0.000020, +0.000035]: a tie.'],
          'v-small',
        )
      : text(
          65,
          600,
          'FQE vs XGBoost: +0.000007 [−0.000020, +0.000035], a tie.',
          'v-small',
        )),
  review: (m) => reviewBars(m),
  verdict: (m) => verdict(m),
};

export function renderPassShootCarry(id: string, m = false, p = false) {
  return composeScene(
    'pass-shoot-carry',
    id,
    config.scenes,
    (s, mm) => overlays[s](mm),
    passShootCarryState,
    m,
    p,
  );
}

export function passShootCarryOpening() {
  return svg(
    'pass-shoot-carry-hero',
    'One held-out moment from Euro 2024',
    'StatsBomb 360 freeze frame: the player on the ball, teammates and opponents in the camera view',
    field('moment', false, 'hero') +
      passShootCarryState('moment')
        .map(
          (s) =>
            `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="${s.fill}"/>`,
        )
        .join(''),
  );
}
