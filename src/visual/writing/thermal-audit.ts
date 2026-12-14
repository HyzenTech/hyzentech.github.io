import configs from '../../data/writing/stories.json';
import data from '../../data/writing/thermal-audit.json';
import { text, line, bar, svg } from './primitives';
import { composeScene } from './stage';
import type { MarkState } from './types';
const config = configs['thermal-classifier-audit'];

// One mark per patient in the 2024 subset. Records carry no patient number;
// positions are layout only, derived from class, split and number band.
type Patient = (typeof data.patients)[number];
const patients: Patient[] = data.patients;
const colour = {
  Healthy: '#45bfc5',
  Benign: '#ee9a45',
  Malignant: '#d55346',
  Sick: '#d99358',
  other: '#4c6169',
};
const jet = ['#274977', '#367dae', '#45bfc5', '#e7d46d', '#ee9a45', '#d55346'];
const sick = (p: Patient) => p.cls !== 'Healthy';

function grid(
  index: number,
  cx: number,
  top: number,
  cols: number,
  gap: number,
) {
  const x = cx + ((index % cols) - (cols - 1) / 2) * gap;
  return { x, y: top + Math.floor(index / cols) * gap };
}
function place(
  key: (p: Patient) => string,
  centres: Record<string, number>,
  top: number,
  cols: number,
  gap: number,
) {
  const seen: Record<string, number> = {};
  return patients.map((p) => {
    const k = key(p);
    const i = (seen[k] = (seen[k] ?? -1) + 1);
    return grid(i, centres[k], top, cols, gap);
  });
}
// On phones, show a label's parts on two lines ending at y; on desktop, one line.
const wrapped = (x: number, y: number, parts: string[], m: boolean) =>
  m
    ? text(x, y - 22, parts[0], 'v-label', 'middle') +
      text(x, y, parts[1], 'v-label', 'middle')
    : text(x, y, parts.join(' '), 'v-label', 'middle');
const sizes = (m: boolean) => ({
  w: m ? 380 : 900,
  gap: m ? 11 : 18,
  r: m ? 4 : 6,
});

export function thermalAuditState(id: string, m = false): MarkState[] {
  const { w, gap, r } = sizes(m);
  let pos: { x: number; y: number }[];
  let fill = (p: Patient) =>
    colour[p.cls as 'Healthy' | 'Benign' | 'Malignant'];
  let opacity: (p: Patient) => number = () => 1;
  const top = m ? 200 : 290;
  if (id === 'claim' || id === 'rebuild') {
    pos = place(
      (p) => p.cls,
      { Healthy: w * 0.2, Benign: w * 0.5, Malignant: w * 0.8 },
      top,
      6,
      gap,
    );
    if (id === 'rebuild') opacity = () => 0;
  } else if (id === 'labels' || id === 'palette') {
    pos = place(
      (p) => (sick(p) ? 'Sick' : 'Healthy'),
      { Healthy: w * 0.27, Sick: w * 0.73 },
      top,
      7,
      gap,
    );
    if (id === 'palette') {
      let j = 0;
      fill = (p) => (p.jet ? jet[j++ % jet.length] : colour.other);
    }
  } else if (id === 'split') {
    const centres = {
      train: w * 0.2,
      'train+validation': w * 0.45,
      validation: w * 0.62,
      test: w * 0.84,
    };
    pos = place((p) => p.split, centres, top, m ? 6 : 8, gap);
    opacity = (p) => (p.split === 'train+validation' ? 1 : 0.85);
  } else {
    // period, fix and result: columns by patient-number band; Healthy above the axis, Sick below.
    const axis = m ? 250 : 360;
    const col = (w - 40) / data.bands.length;
    const seen: Record<string, number> = {};
    const cols = m ? 4 : 6;
    pos = patients.map((p) => {
      const k = p.band + (sick(p) ? 's' : 'h');
      const i = (seen[k] = (seen[k] ?? -1) + 1);
      const x = 20 + col * (p.band + 0.5) + ((i % cols) - (cols - 1) / 2) * gap;
      const row = Math.floor(i / cols) + 1;
      return { x, y: sick(p) ? axis + row * gap : axis - row * gap };
    });
    fill = (p) => (sick(p) ? colour.Sick : colour.Healthy);
    if (id === 'fix')
      opacity = (p) => (p.band === 3 || p.band === 4 ? 1 : 0.15);
    if (id === 'result') opacity = () => 0;
  }
  return patients.map((p, i) => ({
    id: 'patient-' + i,
    x: pos[i].x,
    y: pos[i].y,
    r,
    fill: fill(p),
    opacity: opacity(p),
  }));
}

const count = (f: (p: Patient) => boolean) => patients.filter(f).length;
const overlays: Record<string, (m: boolean) => string> = {
  claim: (m) => {
    const { w } = sizes(m);
    const y = m ? 360 : 545;
    return (
      text(
        w / 2,
        m ? 70 : 95,
        data.reported2024.validation + '%',
        'v-strong',
        'middle',
      ) +
      text(
        w / 2,
        m ? 100 : 130,
        'validation accuracy, 2024 paper',
        'v-label',
        'middle',
      ) +
      text(
        w / 2,
        m ? 128 : 165,
        'Test accuracy: not reported',
        'v-small',
        'middle',
      ) +
      (['Healthy', 'Benign', 'Malignant'] as const)
        .map((c, i) =>
          text(
            w * (0.2 + i * 0.3),
            y,
            `${c} · ${count((p) => p.cls === c)}`,
            'v-label',
            'middle',
          ),
        )
        .join('') +
      text(
        w / 2,
        y + (m ? 35 : 45),
        'One dot = one patient · 95 patients, 1,842 images',
        'v-small',
        'middle',
      )
    );
  },
  rebuild: (m) => {
    const { w } = sizes(m);
    const x = 20,
      bw = w - 100,
      gap = m ? 125 : 165;
    return (
      text(x, 40, 'Accuracy (%) · validation vs test, 3 classes', 'v-label') +
      data.validationVsTest
        .map((r, i) => {
          const y = 85 + i * gap;
          return (
            text(x, y, r.label, 'v-strong') +
            (r.validation === null
              ? text(x, y + 38, 'validation not reported', 'v-small')
              : bar(x, y + 25, (bw * r.validation) / 100, 12, 'v-bar-muted') +
                text(w - 12, y + 37, r.validation + '', 'v-label', 'end')) +
            bar(x, y + 60, (bw * r.test) / 100) +
            text(w - 12, y + 72, r.test + '', 'v-strong', 'end')
          );
        })
        .join('') +
      text(x, m ? 455 : 620, 'Muted: validation / Accent: test', 'v-small')
    );
  },
  labels: (m) => {
    const { w } = sizes(m);
    const y = m ? 400 : 590;
    return (
      text(
        w / 2,
        m ? 60 : 80,
        "DMR's own labels: Healthy or Sick",
        'v-strong',
        'middle',
      ) +
      text(
        w / 2,
        m ? 90 : 115,
        'Benign vs Malignant: my split, no biopsy',
        'v-label',
        'middle',
      ) +
      text(
        w * 0.27,
        m ? 170 : 255,
        `Healthy · ${count((p) => !sick(p))}`,
        'v-label',
        'middle',
      ) +
      text(
        w * 0.73,
        m ? 170 : 255,
        `Sick · ${count(sick)}`,
        'v-label',
        'middle',
      ) +
      text(
        w / 2,
        y,
        `A rule rebuilt from records matches about ${data.labelRuleMatch}%`,
        'v-small',
        'middle',
      )
    );
  },
  palette: (m) => {
    const { w } = sizes(m);
    const y = m ? 400 : 590;
    const im = data.images;
    return (
      text(
        w / 2,
        m ? 60 : 80,
        'Coloured dot = images in the jet colour map',
        'v-strong',
        'middle',
      ) +
      wrapped(
        w * 0.27,
        m ? 170 : 255,
        ['Healthy images:', `${im.healthyJet} of ${im.healthy} jet`],
        m,
      ) +
      wrapped(
        w * 0.73,
        m ? 170 : 255,
        [
          'Sick images:',
          `${im.sickJet} of ${im.sick.toLocaleString('en-US')} jet`,
        ],
        m,
      ) +
      text(
        w / 2,
        y,
        'Colour alone separates Healthy from Sick',
        'v-small',
        'middle',
      )
    );
  },
  split: (m) => {
    const { w } = sizes(m);
    const n = (s: string) =>
      count(
        (p) =>
          p.split === s || (p.split === 'train+validation' && s !== 'test'),
      );
    const y = m ? 170 : 255;
    return (
      text(w * 0.2, y, `Training · ${n('train')}`, 'v-label', 'middle') +
      text(w * 0.45, m ? y - 22 : y, 'Both', 'v-label', 'middle') +
      text(
        w * 0.62,
        y,
        `Validation · ${n('validation')}`,
        'v-label',
        'middle',
      ) +
      text(
        w * 0.84,
        m ? y - 22 : y,
        `Test · ${n('test')}`,
        'v-label',
        'middle',
      ) +
      text(
        w / 2,
        m ? 60 : 80,
        'Original folders, counted by patient',
        'v-strong',
        'middle',
      ) +
      text(
        w / 2,
        m ? 400 : 590,
        `1 patient in two folders · ${data.images.duplicateGroups} groups of duplicate files`,
        'v-small',
        'middle',
      ) +
      text(
        w / 2,
        m ? 425 : 620,
        `Test: ${data.images.testPatients} patients behind ${data.images.testImages} images`,
        'v-small',
        'middle',
      )
    );
  },
  period: (m) => {
    const { w } = sizes(m);
    const axis = m ? 250 : 360;
    const col = (w - 40) / data.bands.length;
    const pd = data.period;
    return (
      line(20, axis, w - 20, axis) +
      data.bands
        .map((b, i) =>
          text(
            20 + col * (i + 0.5),
            axis + 5 - (m ? 120 : 175),
            b,
            'v-small',
            'middle',
          ),
        )
        .join('') +
      text(
        20,
        m ? 60 : 70,
        'Healthy ↑ · patient-number band · Sick ↓',
        'v-label',
      ) +
      text(
        w / 2,
        m ? 420 : 600,
        `Healthy numbered 150+: ${pd.lateCalledSick} of ${pd.lateHealthy} called Sick`,
        'v-strong',
        'middle',
      ) +
      text(
        w / 2,
        m ? 448 : 632,
        `Healthy below 150: ${pd.earlyCalledSick} of ${pd.earlyHealthy} · p = ${pd.fisherP}`,
        'v-small',
        'middle',
      )
    );
  },
  fix: (m) => {
    const { w } = sizes(m);
    const axis = m ? 250 : 360;
    const col = (w - 40) / data.bands.length;
    return (
      line(20, axis, w - 20, axis) +
      `<rect x="${20 + col * 3}" y="${m ? 115 : 165}" width="${col * 2}" height="${m ? 270 : 390}" class="v-unknown" opacity=".35"/>` +
      text(
        20 + col * 4,
        m ? 105 : 150,
        'Kept: patients 150–300',
        'v-label',
        'middle',
      ) +
      text(
        20,
        m ? 40 : 45,
        'Redrawn from raw °C on one grey scale',
        'v-small',
      ) +
      text(
        20,
        m ? 62 : 72,
        "DMR's labels · every patient in one split",
        'v-small',
      ) +
      text(
        w / 2,
        m ? 420 : 600,
        'Dots show the 2024 subset only',
        'v-small',
        'middle',
      )
    );
  },
  result: (m) => {
    const { w } = sizes(m);
    const x = 20,
      bw = w - 100,
      gap = m ? 88 : 125,
      top = m ? 107 : 85;
    const c = data.corrected;
    const rows = [
      ...c.results,
      { label: 'Three classes, same clean pipeline', ...c.threeClass },
    ];
    return (
      text(x, 40, 'Test accuracy (%) · Healthy vs Sick, split v4', 'v-label') +
      rows
        .map((r, i) => {
          const y = top + i * gap;
          const label =
            m && i === 0
              ? text(x, y - 22, r.label.split(' (')[0], 'v-strong') +
                text(x, y, '(' + r.label.split(' (')[1], 'v-strong')
              : text(x, y, r.label, i === 0 ? 'v-strong' : 'v-label');
          return (
            label +
            bar(
              x,
              y + 22,
              (bw * r.accuracy) / 100,
              12,
              i === 0 ? 'v-bar' : 'v-bar-muted',
            ) +
            text(w - 12, y + 34, r.accuracy + '', 'v-strong', 'end') +
            text(x, y + 58, 'macro-F1 ' + r.macroF1.toFixed(2), 'v-small')
          );
        })
        .join('') +
      text(
        x,
        m ? 465 : 640,
        `${c.testPatients.healthy} Healthy + ${c.testPatients.sick} Sick test patients · intervals overlap`,
        'v-small',
      )
    );
  },
};
export const renderThermalAudit = (id: string, m = false, p = false) =>
  composeScene(
    'thermal-audit',
    id,
    config.scenes,
    (s, mm) => overlays[s](mm),
    thermalAuditState,
    m,
    p,
  );
export function thermalAuditOpening() {
  return svg(
    'thermal-audit-hero',
    'Patients by recording period',
    'One dot per patient in the 2024 subset; Healthy above the axis, Sick below',
    thermalAuditState('period')
      .map((p) => `<circle cx="${p.x}" cy="${p.y}" r="6" fill="${p.fill}"/>`)
      .join(''),
  );
}
