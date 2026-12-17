import configs from '../../data/writing/stories.json';
import data from '../../data/writing/opposition-scout.json';
import { text, line, bar, svg } from './primitives';
import { composeScene } from './stage';
import type { MarkState } from './types';
const config = configs['opposition-scout'];

// Evidence: src/data/writing/opposition-scout.json, written by `python -m scout.site_evidence`
// in the opposition-scout repository from its check results and the "Spain before the final" report.
const colour = { you: '#f2b630', mate: '#3ba9e0', opp: '#e0525b' };
const matches = data.spain_matches;
const moment = data.moment;
const spain = data.hindsight.spain;
const lev = data.hindsight.leverkusen;
const judged = spain.rows.filter((r) => r.judged);
const lines = (x: number, y: number, rows: string[], cls: string, gap = 24) =>
  rows.map((r, i) => text(x, y + i * gap, r, cls)).join('');

// ------------------------------------------------------------------ persistent marks
// Spain's seven Euro 2024 matches (six before the final, then the final), and the
// players of one 360 frame from the quarter-final.

function matchDots(id: string, m: boolean): MarkState[] {
  return matches.map((g, i) => {
    let x = 0,
      y = 0,
      r = m ? 7 : 10,
      opacity = 0;
    if (id === 'final') {
      [x, y] = m ? [40, 70 + i * 52] : [95 + i * 118, 300];
      r = g.final ? (m ? 11 : 15) : r;
      opacity = 1;
    } else if (id === 'report' || id === 'held') {
      [x, y] = m ? [250 + i * 17, 26] : [560 + i * 30, 40];
      r = m ? 5 : 7;
      opacity = g.final ? (id === 'held' ? 1 : 0.2) : 1;
    }
    return {
      id: 'match-' + i,
      x,
      y,
      r,
      opacity,
      fill: g.final ? 'var(--text)' : colour.mate,
    };
  });
}

// Spain's own half, attacking left to right (StatsBomb yards: 120 x 80, y down).
function pitchBox(m: boolean) {
  return m ? { s: 3.9, left: 20, top: 40 } : { s: 7, left: 40, top: 60 };
}
const P = (m: boolean) => {
  const { s, left, top } = pitchBox(m);
  return (x: number, y: number): [number, number] => [
    left + x * s,
    top + y * s,
  ];
};

function playerMarks(id: string, m: boolean): MarkState[] {
  const p = P(m),
    shown = id === 'moment';
  const players = moment.players.map((pl, i) => {
    const [x, y] = p(pl.x, pl.y);
    return {
      id: 'player-' + i,
      x,
      y,
      r: m ? 5 : 8,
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
      r: m ? 7 : 11,
      fill: colour.you,
      opacity: shown ? 1 : 0,
    },
  ];
}

export function oppositionScoutState(id: string, m = false): MarkState[] {
  return [...matchDots(id, m), ...playerMarks(id, m)];
}

// ------------------------------------------------------------------ scenes

function timeline(m: boolean) {
  if (m) {
    return (
      matches
        .map((g, i) => {
          const y = 70 + i * 52,
            [day, ...rest] = g.label.split(' ');
          return (
            (i ? line(40, y - 40, 40, y - 12, 'v-rule') : '') +
            text(66, y - 2, `${day} ${rest[0]}`, 'v-small') +
            text(
              66,
              y + 18,
              rest.slice(2).join(' '),
              g.final ? 'v-strong' : 'v-label',
            )
          );
        })
        .join('') +
      text(200, 200, 'What England', 'v-label') +
      text(200, 224, 'could study:', 'v-label') +
      text(200, 252, '6 matches', 'v-strong') +
      text(200, 400, 'Then the final.', 'v-label')
    );
  }
  return (
    line(95, 300, 805, 300, 'v-rule') +
    matches
      .map((g, i) => {
        const x = 95 + i * 118,
          [day, mon, , ...opp] = g.label.split(' ');
        return (
          text(x, 350, `${day} ${mon}`, 'v-small', 'middle') +
          text(
            x,
            378,
            opp.slice(0, -1).join(' '),
            g.final ? 'v-strong' : 'v-label',
            'middle',
          ) +
          text(x, 404, opp.slice(-1)[0], 'v-small', 'middle')
        );
      })
      .join('') +
    line(80, 240, 700, 240, 'v-measure') +
    text(80, 222, 'What England could study: six matches', 'v-label') +
    text(805, 222, 'The final', 'v-strong', 'middle') +
    text(805, 252, '14 July 2024', 'v-small', 'middle') +
    text(
      80,
      520,
      'Score from Spain’s side. StatsBomb open data has every Euro 2024 match',
      'v-small',
    ) +
    text(80, 546, 'with 360 freeze frames.', 'v-small')
  );
}

function reportBars(m: boolean) {
  const w = m ? 380 : 900,
    x = m ? 20 : 65,
    top = m ? 80 : 135,
    gap = m ? 76 : 96,
    bw = w - x - (m ? 95 : 150);
  return (
    text(
      x,
      m ? 31 : 46,
      m
        ? 'Built from 6 matches'
        : 'Built from the six matches before the final',
      'v-small',
    ) +
    data.report
      .map((r, i) => {
        const y = top + i * gap,
          max = Math.max(r.spain_value, r.others_value) * 1.1;
        const label = m
          ? r.label
              .replace(/ \(.*\)$/, '')
              .replace('Height of ball wins, mean', 'Height of ball wins')
          : r.label;
        return (
          text(x, y, `${r.question} · ${label}`, m ? 'v-small' : 'v-label') +
          bar(x, y + 12, (bw * r.spain_value) / max, m ? 12 : 14) +
          bar(
            x,
            y + (m ? 28 : 32),
            (bw * r.others_value) / max,
            m ? 7 : 9,
            'v-bar-muted',
          ) +
          text(
            w - 15,
            y + (m ? 24 : 27),
            `Spain ${r.spain}`,
            m ? 'v-small' : 'v-strong',
            'end',
          ) +
          text(
            w - 15,
            y + (m ? 42 : 50),
            `others ${r.others}`,
            'v-small',
            'end',
          )
        );
      })
      .join('') +
    (m
      ? text(x, 462, 'Thick bar: Spain. Thin: all other teams.', 'v-small')
      : text(
          x,
          628,
          'Thick bar: Spain. Thin bar: all other Euro 2024 teams. Each number carries its n in the report.',
          'v-small',
        ))
  );
}

function arrow(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  head: number,
  cls: string,
  fill: string,
) {
  const d = Math.hypot(x2 - x1, y2 - y1) || 1,
    ux = (x2 - x1) / d,
    uy = (y2 - y1) / d,
    hx = x2 - ux * head,
    hy = y2 - uy * head;
  return (
    `<line x1="${x1}" y1="${y1}" x2="${hx}" y2="${hy}" class="${cls}"/>` +
    `<polygon points="${x2},${y2} ${hx - uy * head * 0.5},${hy + ux * head * 0.5} ${hx + uy * head * 0.5},${hy - ux * head * 0.5}" fill="${fill}"/>`
  );
}

function halfPitch(m: boolean, key = '') {
  const { s } = pitchBox(m),
    p = P(m);
  const [x0, y0] = p(0, 0),
    [bx, by] = p(0, 18),
    [sx, sy] = p(0, 30),
    [gx, gy] = p(-2, 36),
    [dx, d1] = p(18, 32),
    [, d2] = p(18, 48),
    [cx, c1] = p(60, 30),
    [, c2] = p(60, 50),
    [px, py] = p(12, 40);
  const clip = `os-clip-${key || (m ? 'm' : 'd')}`;
  const cam = moment.camera.map((c) => p(c[0], c[1]).join(',')).join(' ');
  return (
    `<clipPath id="${clip}"><rect x="${x0}" y="${y0}" width="${60 * s}" height="${80 * s}"/></clipPath>` +
    `<polygon points="${cam}" fill="var(--muted)" fill-opacity="0.13" clip-path="url(#${clip})"/>` +
    `<g class="v-pitch"><rect x="${x0}" y="${y0}" width="${60 * s}" height="${80 * s}"/>` +
    `<rect x="${bx}" y="${by}" width="${18 * s}" height="${44 * s}"/>` +
    `<rect x="${sx}" y="${sy}" width="${6 * s}" height="${20 * s}"/>` +
    `<rect x="${gx}" y="${gy}" width="${2 * s}" height="${8 * s}"/>` +
    `<path d="M${dx},${d1} A${10 * s},${10 * s} 0 0 1 ${dx},${d2}"/>` +
    `<path d="M${cx},${c1} A${10 * s},${10 * s} 0 0 0 ${cx},${c2}"/></g>` +
    `<circle cx="${px}" cy="${py}" r="2.5" fill="var(--border)"/>` +
    text(x0, y0 - 14, 'Spain attack →', 'v-small')
  );
}

function momentScene(m: boolean) {
  const p = P(m),
    head = m ? 7 : 11;
  const near = moment.nearest
    .map((n, i) => {
      const [ax, ay] = p(n.ball[0], n.ball[1]),
        [ex, ey] = p(n.end[0], n.end[1]);
      return (
        arrow(ax, ay, ex, ey, m ? 6 : 9, 'v-measure', 'var(--text)') +
        `<circle cx="${ax}" cy="${ay}" r="${m ? 7 : 10}" class="v-node"/>` +
        `<text x="${ax}" y="${ay + (m ? 4 : 5)}" class="v-small" text-anchor="middle" style="font-size:${m ? 10 : 13}px">${i + 1}</text>`
      );
    })
    .join('');
  const [qx, qy] = p(moment.ball[0], moment.ball[1]),
    [qex, qey] = p(moment.end[0], moment.end[1]);
  const query = arrow(qx, qy, qex, qey, head, 'v-centroid', 'var(--text)');
  const list = moment.nearest.map(
    (n, i) =>
      `${i + 1}  ${n.tags}/5 · ${n.note.split(' · ')[0].replace(', complete', '')}`,
  );
  if (m) {
    return (
      halfPitch(m) +
      near +
      query +
      text(
        270,
        60,
        `${moment.minute} ${moment.player.split(' ').slice(-1)[0]}`,
        'v-small',
      ) +
      text(270, 82, moment.match.replace(/ \(.*$/, ''), 'v-small') +
      text(270, 120, 'Nearest 5,', 'v-small') +
      text(270, 140, 'tags shared:', 'v-small') +
      lines(
        270,
        168,
        list.map((l) => l.replace('Pass', 'pass').replace('Carry', 'carry')),
        'v-small',
        24,
      ) +
      lines(
        20,
        400,
        [
          'Solid: the query. Dashed: its 5 nearest',
          'moments from Spain’s other matches,',
          'flipped to the same side.',
        ],
        'v-small',
        22,
      )
    );
  }
  return (
    halfPitch(m) +
    near +
    query +
    text(520, 110, `${moment.minute} ${moment.player}`, 'v-strong') +
    text(
      520,
      140,
      `${moment.note.split(' · ')[0]}, ${moment.match.replace(/\(H\), /, '· ')}`,
      'v-small',
    ) +
    text(520, 200, 'Its 5 nearest in Spain’s other matches', 'v-label') +
    lines(520, 236, list, 'v-label', 34) +
    lines(
      520,
      440,
      [
        'Tags: zone, pressure, play pattern,',
        'action and outcome.',
        'Solid arrow: the query.',
        'Dashed: the nearest five, flipped',
        'to the same side where needed.',
      ],
      'v-small',
      26,
    )
  );
}

// Each judged pattern on its own scale: the 90% range of the six earlier matches is drawn
// the same width for every row, the final's value is placed against it.
function held(m: boolean) {
  const pos = (r: (typeof judged)[number]) =>
    Math.max(-0.25, Math.min(1.25, (r.later - r.lo) / (r.hi - r.lo || 1)));
  const missed = judged.find((r) => !r.held);
  if (m) {
    const A = 90,
      B = 290,
      X = (v: number) => A + v * (B - A);
    return (
      text(20, 31, 'Spain: 6 matches, then', 'v-small') +
      text(20, 96, `${spain.held} of ${spain.judged}`, 'v-strong') +
      text(20, 122, 'judged patterns held in the final', 'v-label') +
      `<rect x="${A}" y="170" width="${B - A}" height="110" fill="var(--muted)" fill-opacity="0.13"/>` +
      text(A, 162, '90% range from the 6 matches', 'v-small') +
      judged
        .map((r, i) => {
          const y = 182 + (i % 6) * 18;
          return `<circle cx="${X(pos(r))}" cy="${y}" r="6" fill="${r.held ? colour.mate : colour.opp}"/>`;
        })
        .join('') +
      (missed
        ? lines(
            20,
            320,
            [
              `Red: ${missed.label.toLowerCase()},`,
              `${missed.early_fmt} before, ${missed.later_fmt} in the final.`,
            ],
            'v-small',
            22,
          )
        : '') +
      lines(
        20,
        390,
        [
          `${spain.patterns - spain.judged} build-up patterns: too few goal`,
          'kicks in one match to judge.',
          'Each dot: one pattern, its own scale.',
        ],
        'v-small',
        22,
      )
    );
  }
  const A = 540,
    B = 760,
    X = (v: number) => A + v * (B - A),
    top = 112,
    gap = 28;
  return (
    text(40, 46, 'Spain: the six earlier matches, then the final', 'v-label') +
    text(A, 92, '90% range, six matches', 'v-small') +
    `<rect x="${A}" y="${top - 16}" width="${B - A}" height="${(judged.length - 1) * gap + 30}" fill="var(--muted)" fill-opacity="0.12"/>` +
    judged
      .map((r, i) => {
        const y = top + i * gap;
        return (
          text(40, y + 6, r.label, 'v-label') +
          `<circle cx="${X(pos(r))}" cy="${y}" r="8" fill="${r.held ? colour.mate : colour.opp}"/>` +
          text(890, y + 6, r.later_fmt, 'v-label', 'end')
        );
      })
      .join('') +
    text(
      40,
      612,
      `${spain.held} of ${spain.judged} judged patterns held. Dot: the final's value (each row its own scale; red: outside the range).`,
      'v-small',
    ) +
    text(
      40,
      638,
      `Not judged: ${spain.patterns - spain.judged} build-up patterns, too few goal kicks in one match.`,
      'v-small',
    )
  );
}

function season(m: boolean) {
  const w = m ? 380 : 900,
    x = m ? 20 : 65,
    bw = w - x - (m ? 112 : 160);
  const rows = [
    {
      label: `Spain: ${spain.early} vs ${spain.later}`,
      held: spain.held,
      of: spain.judged,
    },
    {
      label: `Leverkusen: ${lev.early} vs ${lev.later}`,
      held: lev.held,
      of: lev.judged,
    },
  ];
  const head =
    rows
      .map((r, i) => {
        const y = (m ? 40 : 70) + i * (m ? 70 : 90);
        return (
          text(x, y, r.label, m ? 'v-small' : 'v-label') +
          bar(x, y + 14, (bw * r.held) / r.of, m ? 12 : 16) +
          bar(
            x + (bw * r.held) / r.of,
            y + 14,
            (bw * (r.of - r.held)) / r.of,
            m ? 12 : 16,
            'v-bar-muted',
          ) +
          text(
            w - 15,
            y + (m ? 26 : 30),
            `${r.held} of ${r.of}`,
            'v-strong',
            'end',
          )
        );
      })
      .join('') +
    text(
      x,
      m ? 196 : 280,
      'Did not hold for Leverkusen:',
      m ? 'v-label' : 'v-strong',
    );
  const body = lev.not_held
    .map((r, i) => {
      const y = (m ? 232 : 330) + i * (m ? 70 : 100);
      return (
        text(x, y, r.label, m ? 'v-label' : 'v-strong') +
        text(
          x,
          y + (m ? 24 : 30),
          `${r.early_fmt} → ${r.later_fmt}`,
          m ? 'v-small' : 'v-label',
        ) +
        text(x, y + (m ? 46 : 56), `90% range ${r.range_fmt}`, 'v-small')
      );
    })
    .join('');
  return head + body;
}

function ask(m: boolean) {
  const a = data.checks.ask,
    w = m ? 380 : 900,
    x = m ? 20 : 65,
    bw = w - x - (m ? 85 : 150),
    tx = x + (bw * a.target_pct) / 100;
  const rows = [
    {
      label: 'Picked the right question',
      value: a.templates_pct,
      n: a.templates,
    },
    { label: 'Refused what it should', value: a.refusals_pct, n: a.refusals },
  ];
  return (
    text(
      x,
      m ? 31 : 50,
      m
        ? '60 questions written by hand, run once'
        : 'Check 5: 60 questions written by hand, run once',
      'v-small',
    ) +
    rows
      .map((r, i) => {
        const y = (m ? 80 : 130) + i * (m ? 80 : 110);
        return (
          text(x, y, r.label, 'v-label') +
          bar(x, y + 14, (bw * r.value) / 100, m ? 14 : 18) +
          text(w - 15, y + (m ? 27 : 31), `${r.value}%`, 'v-strong', 'end') +
          text(w - 15, y + (m ? 49 : 57), r.n, 'v-small', 'end')
        );
      })
      .join('') +
    line(tx, m ? 70 : 115, tx, m ? 250 : 360, 'v-measure') +
    text(tx, m ? 268 : 384, `target ${a.target_pct}%`, 'v-small', 'middle') +
    text(x, m ? 330 : 470, String(a.unchecked), 'v-strong') +
    (m
      ? lines(
          x + 36,
          330,
          ['numbers on the page that', 'aren’t in the tables'],
          'v-label',
          24,
        ) +
        lines(
          x,
          400,
          [
            'The model only picks the question.',
            'Every number comes from SQL.',
          ],
          'v-small',
          22,
        )
      : text(
          x + 40,
          470,
          'numbers on the page that aren’t in the tables',
          'v-label',
        ) +
        lines(
          x,
          540,
          [
            'The model only picks which question was asked. Every number comes from SQL, and its',
            'wording is kept only if each number in it is one of the table’s.',
          ],
          'v-small',
          26,
        ))
  );
}

const overlays: Record<string, (m: boolean) => string> = {
  final: (m) => timeline(m),
  report: (m) => reportBars(m),
  moment: (m) => momentScene(m),
  held: (m) => held(m),
  season: (m) => season(m),
  ask: (m) => ask(m),
};

export function renderOppositionScout(id: string, m = false, p = false) {
  return composeScene(
    'opposition-scout',
    id,
    config.scenes,
    (s, mm) => overlays[s](mm),
    oppositionScoutState,
    m,
    p,
  );
}

export function oppositionScoutOpening() {
  return svg(
    'opposition-scout-hero',
    'Spain building from a goal kick, Euro 2024 quarter-final',
    `StatsBomb 360 freeze frame: ${moment.player} on the ball in Spain’s own half under pressure, teammates and opponents in the camera view, and the pass he played`,
    halfPitch(false, 'hero') +
      (() => {
        const p = P(false),
          [qx, qy] = p(moment.ball[0], moment.ball[1]),
          [ex, ey] = p(moment.end[0], moment.end[1]);
        return arrow(qx, qy, ex, ey, 11, 'v-centroid', 'var(--text)');
      })() +
      playerMarks('moment', false)
        .map(
          (s) =>
            `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="${s.fill}"/>`,
        )
        .join(''),
  );
}
