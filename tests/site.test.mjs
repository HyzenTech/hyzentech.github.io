import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const html = (route) =>
  readFile(new URL('../dist/' + route + 'index.html', import.meta.url), 'utf8');
test('Selected work, Work and Writing list the most recent post first', async () => {
  const { readdir } = await import('node:fs/promises');
  const dates = {};
  for (const kind of ['work', 'writing']) {
    const dir = new URL('../src/content/' + kind + '/', import.meta.url);
    for (const f of await readdir(dir)) {
      const text = await readFile(new URL(f, dir), 'utf8');
      dates[kind + '/' + f.replace(/\.mdx?$/, '')] =
        text.match(/^date:\s*'?([\d-]+)/m)[1];
    }
  }
  const order = (body, block, kind) =>
    [
      ...body.matchAll(
        new RegExp(block + '[\\s\\S]*?href="/' + kind + '/([a-z0-9-]+)/"', 'g'),
      ),
    ].map((m) => kind + '/' + m[1]);
  const newestFirst = (ids, label) => {
    assert.ok(ids.length > 1, label);
    for (let i = 1; i < ids.length; i++)
      assert.ok(
        dates[ids[i - 1]] >= dates[ids[i]],
        label + ': ' + ids[i - 1] + ' before ' + ids[i],
      );
  };
  const home = await html('');
  const selected = order(home, 'class="feature-section', 'work');
  newestFirst(selected, 'home selected work');
  assert.equal(selected[0], 'work/opposition-scout');
  newestFirst(order(home, 'class="writing-row', 'writing'), 'home writing');
  const work = order(await html('work/'), 'class="work-row"', 'work');
  newestFirst(work, 'work page');
  assert.equal(
    work.length,
    Object.keys(dates).filter((k) => k.startsWith('work/')).length,
  );
  newestFirst(
    order(await html('writing/'), 'class="writing-row', 'writing'),
    'writing page',
  );
});
test('Opposition Scout demo links open the copy built with the site', async () => {
  const { stat } = await import('node:fs/promises');
  for (const route of ['work/opposition-scout/', 'writing/opposition-scout/']) {
    const body = await html(route);
    assert.ok(
      !body.includes(
        'href="https://hyzentech.github.io/demos/opposition-scout',
      ),
      route,
    );
    assert.ok(body.includes('href="/demos/opposition-scout/"'), route);
  }
  for (const page of [
    'index',
    'bayer-leverkusen',
    'spain',
    'england',
    'spain-before-final',
  ])
    await stat(
      new URL(
        '../dist/demos/opposition-scout/' + page + '.html',
        import.meta.url,
      ),
    );
});
test('Every Writing article has canonical chapters and a complete readable visual fallback', async () => {
  for (const [slug, count, marks] of [
    ['football-recruitment-intelligence-engine', 8, 303],
    ['breast-thermal-classification', 8, 121],
    ['football-tracking-compactness', 6, 10],
    ['badi-analytics', 6, 36],
    ['thermal-classifier-audit', 8, 95],
    ['pass-shoot-carry', 7, 16],
    ['opposition-scout', 6, 20],
  ]) {
    const body = await html('writing/' + slug + '/');
    const ids = [...body.matchAll(/data-writing-step="([^"]+)"/g)].map(
      (m) => m[1],
    );
    assert.equal(ids.length, count, slug);
    assert.equal(new Set(ids).size, count);
    assert.equal((body.match(/data-writing-inline=/g) || []).length, count);
    assert.equal((body.match(/data-writing-stage/g) || []).length, 1);
    for (const id of ids) {
      assert.ok(body.includes('href="#' + id + '"'), slug + ': ' + id);
      assert.ok(body.includes('data-writing-inline="' + id + '"'));
    }
    if (slug === 'football-recruitment-intelligence-engine') {
      assert.equal((body.match(/data-recruitment-step=/g) || []).length, 8);
      assert.equal((body.match(/data-recruitment-canvas/g) || []).length, 1);
      // Persistent profile identities are retained in the approved canvas.
      const stage = body.split('data-recruitment-canvas')[1].split('</svg>')[0];
      assert.equal((stage.match(/data-profile=/g) || []).length, marks);
    } else {
      const stage = body.split('data-writing-stage')[1].split('</svg>')[0];
      assert.equal((stage.match(/data-shared-mark=/g) || []).length, marks);
      assert.equal((stage.match(/data-visual-layer=/g) || []).length, count);
      assert.equal((body.match(/data-scene-config/g) || []).length, 1);
    }
  }
});

test('Published articles and cases are searchable with explicit content types', async () => {
  for (const [route, type] of [
    ['work/football-recruitment-engine/', 'Work'],
    ['work/breast-thermal-classification/', 'Work'],
    ['work/badi/', 'Work'],
    ['writing/football-recruitment-intelligence-engine/', 'Writing'],
    ['writing/football-tracking-compactness/', 'Writing'],
    ['writing/breast-thermal-classification/', 'Writing'],
    ['writing/badi-analytics/', 'Writing'],
    ['notes/thermal-metric-reconciliation/', 'Notes'],
  ]) {
    const body = await html(route);
    assert.ok(body.includes('data-pagefind-body'));
    const meta = body
      .match(/data-pagefind-meta="type"[^>]*>([^<]*)</)?.[1]
      .trim();
    assert.equal(meta, type, route);
    assert.equal((body.match(/<h1[ >]/g) || []).length, 1);
  }
});
test('Research discrepancy stays labeled, with no invented test accuracy', async () => {
  const body = await html('work/breast-thermal-classification/');
  for (const text of ['85.63%', '73.17%', '72.89%', 'reconciled'])
    assert.ok(body.includes(text));
  assert.ok(body.includes('No test-set accuracy is invented'));
});
test('Legacy article URLs forward to the published Writing route', async () => {
  const body = await html('blog/football-recruitment-intelligence-engine/');
  assert.ok(
    body.includes('/writing/football-recruitment-intelligence-engine/'),
  );
});
test('Resume links serve the unchanged user-supplied PDF', async () => {
  const body = await html('resume/');
  assert.ok(body.includes('View Resume'));
  assert.ok(body.includes('Download PDF'));
  assert.ok(body.includes('download="Muhammad_Hafiz_CV_AI_Engineer.pdf"'));
  const pdf = await readFile(
    new URL(
      '../dist/resume/Muhammad_Hafiz_CV_AI_Engineer.pdf',
      import.meta.url,
    ),
  );
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  const { createHash } = await import('node:crypto');
  assert.equal(
    createHash('sha256').update(pdf).digest('hex'),
    '53154ff36ece6702a5b8c6954e8def64a8838906fe759d852d20095e5e4659f2',
  );
});
