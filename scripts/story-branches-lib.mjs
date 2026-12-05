// Story Branches: Notion rows -> the branch graph the app bundles, plus checks and an outline.
// Pure functions, no network, no AI. Works with public Notion API pages and flat connector rows.

const textOf = (arr) => (Array.isArray(arr) ? arr.map((x) => x.plain_text ?? x.text?.content ?? '').join('') : '');
const yes = (v) => v === true || v === '__YES__' || v === 'true';
const str = (v) => (v == null ? '' : String(v)).trim();
const tagsOf = (v) => {
  if (Array.isArray(v)) return v.map((x) => str(x?.name ?? x)).filter(Boolean);
  const s = str(v);
  if (s.startsWith('[')) { try { return JSON.parse(s).map(str).filter(Boolean); } catch { /* fall through */ } }
  return s.split(/[,;]/).map((x) => x.trim().toLowerCase()).filter(Boolean);
};

const COLS = ['Node ID', 'Scene', 'Text', 'Status', 'Choice A label', 'Choice A next', 'Choice A quest tags', 'Choice A side quest', 'Choice B label', 'Choice B next', 'Choice B quest tags', 'Choice B side quest', 'Side quest bonus line', 'Ending', 'Sample', 'Notes'];

function apiValue(p) {
  if (!p) return '';
  switch (p.type) {
    case 'title': return textOf(p.title);
    case 'rich_text': return textOf(p.rich_text);
    case 'select': return p.select?.name ?? '';
    case 'status': return p.status?.name ?? '';
    case 'multi_select': return (p.multi_select || []).map((o) => o.name);
    case 'checkbox': return p.checkbox === true;
    default: return '';
  }
}

/** One row (API page or connector row) -> plain object keyed by column name. */
export function flattenRow(r) {
  const get = r && r.properties ? (c) => apiValue(r.properties[c]) : (c) => r[c];
  const o = {};
  for (const c of COLS) o[c] = get(c);
  return o;
}

export function flattenAny(raw) {
  const rows = Array.isArray(raw) ? raw : raw.results ?? [];
  return rows.map(flattenRow);
}

const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ' };
/** One story line per line break. Connector exports use <br /> for breaks and may escape a few characters. */
export function splitLines(v) {
  return str(v)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (m) => ENT[m])
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

function choiceFrom(r, k) {
  const next = str(r[`Choice ${k} next`]);
  const label = str(r[`Choice ${k} label`]);
  if (!next && !label) return null;
  return { label, next, tags: tagsOf(r[`Choice ${k} quest tags`]), sideQuest: str(r[`Choice ${k} side quest`]) || null };
}

/**
 * Flat rows -> graph. Draft rows are left out. Retired rows stay (for anyone who already passed them).
 * Sample rows are only kept in sample mode. Scene info (title, character, spell line) comes from
 * sampleContent scenes when the Scene key matches one, otherwise it is inherited from the node before it.
 */
export function buildGraph(flat, { sample = false, scenes = {}, source = '', syncedAt = '' } = {}) {
  const skipped = { draft: [], sample: [], blank: [] };
  const nodes = [];
  for (const r of flat) {
    const id = str(r['Node ID']);
    if (!id) { skipped.blank.push(r); continue; }
    const status = str(r.Status) || 'Draft';
    if (status === 'Draft') { skipped.draft.push(id); continue; }
    const isSample = yes(r.Sample);
    if (isSample && !sample) { skipped.sample.push(id); continue; }
    const ending = ['A', 'B'].includes(str(r.Ending)) ? str(r.Ending) : null;
    const choices = [choiceFrom(r, 'A'), choiceFrom(r, 'B')].filter(Boolean);
    nodes.push({
      id,
      scene: str(r.Scene) || id,
      status: status === 'Retired' ? 'Retired' : 'Ready',
      sample: isSample,
      ending,
      lines: splitLines(r.Text),
      choices,
      bonusLine: str(r['Side quest bonus line']) || null,
    });
  }
  const start = findStart(nodes);
  // Scene info: copy from known scenes, else inherit from the first node that points here.
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const parentOf = new Map();
  for (const n of nodes) for (const c of n.choices) if (!parentOf.has(c.next)) parentOf.set(c.next, n.id);
  const info = new Map();
  const resolve = (id, seen = new Set()) => {
    if (info.has(id)) return info.get(id);
    const n = byId.get(id);
    if (!n || seen.has(id)) return null;
    seen.add(id);
    const known = scenes[n.scene];
    let v;
    if (known) v = { title: known.title, character: known.character, spellLine: known.spellLine, sideQuest: known.sideQuest ?? null, eveningLine: known.eveningLine ?? '' };
    else {
      const parent = parentOf.has(id) ? resolve(parentOf.get(id), seen) : null;
      v = { title: n.scene, character: parent?.character ?? Object.values(scenes)[0]?.character ?? '', spellLine: 'For today, try {tool}.', sideQuest: null, eveningLine: '' };
    }
    info.set(id, v);
    return v;
  };
  // Stable order for clean diffs: walk from the start (A before B), then anything left (Retired) by id.
  const order = new Map();
  const queue = start ? [start] : [];
  while (queue.length) {
    const id = queue.shift();
    if (order.has(id) || !byId.has(id)) continue;
    order.set(id, order.size);
    for (const c of byId.get(id).choices) queue.push(c.next);
  }
  const rank = (n) => (order.has(n.id) ? order.get(n.id) : 1e6);
  const out = [...nodes].sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id)).map((n) => ({ ...n, ...resolve(n.id) }));
  return { graph: { source, syncedAt, mode: sample ? 'sample' : 'real', start, nodes: out }, skipped };
}

/** The start is the one Ready node nothing points to. */
export function findStart(nodes) {
  const ready = nodes.filter((n) => n.status === 'Ready');
  const targeted = new Set(nodes.flatMap((n) => n.choices.map((c) => c.next)));
  const roots = ready.filter((n) => !targeted.has(n.id));
  return roots.length ? roots[0].id : ready[0]?.id ?? '';
}

/** Every path from start to an ending (graph is checked for loops first). */
export function allPaths(graph) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const out = [];
  const walk = (id, path, picks) => {
    const n = byId.get(id);
    if (!n || path.includes(id) || path.length > 500) return;
    const p = [...path, id];
    if (n.ending) { out.push({ nodes: p, picks, ending: n.ending }); return; }
    n.choices.forEach((c, i) => walk(c.next, p, n.choices.length > 1 ? [...picks, i === 0 ? 'A' : 'B'] : picks));
  };
  if (graph.start) walk(graph.start, [], []);
  return out;
}

/**
 * Plain-word checks. errors stop the sync; warnings are printed.
 * knownTags: quest tags the app understands (problem ids and tool ids).
 */
export function validateGraph(graph, { knownTags = null, stepsPerDay = [7, 4], unevenRatio = 1.5 } = {}) {
  const errors = [];
  const warnings = [];
  const byId = new Map();
  for (const n of graph.nodes) {
    if (byId.has(n.id)) errors.push(`Node "${n.id}" is used twice. Each Node ID has to be different.`);
    byId.set(n.id, n);
  }
  if (!graph.nodes.some((n) => n.status === 'Ready')) {
    errors.push(graph.mode === 'real' ? 'There are no Ready rows that are not Sample yet, so there is nothing to export.' : 'There are no Ready rows.');
    return { errors, warnings, paths: [], stats: null };
  }
  const ready = graph.nodes.filter((n) => n.status === 'Ready');
  const targeted = new Set(graph.nodes.flatMap((n) => n.choices.map((c) => c.next)));
  const roots = ready.filter((n) => !targeted.has(n.id));
  if (roots.length === 0) errors.push('Every Ready node has something pointing to it, so there is no clear start. One of the arrows probably goes back to the beginning (a loop).');
  if (roots.length > 1) errors.push(`More than one node has nothing pointing to it: ${roots.map((n) => `"${n.id}"`).join(', ')}. Only the first one ("${roots[0].id}") can be the start; the others can never be reached.`);

  for (const n of graph.nodes) {
    if (n.status !== 'Ready') continue;
    if (n.lines.length === 0) errors.push(`Node "${n.id}" has no Text.`);
    if (n.ending && n.choices.length) errors.push(`Node "${n.id}" is an ending but also has choices. Endings can't lead anywhere.`);
    if (!n.ending && n.choices.length === 0) errors.push(`Node "${n.id}" is a dead end: it is not an ending and has no Choice A next.`);
    const labelled = n.choices.filter((c) => c.label);
    if (n.choices.length === 2 && labelled.length < 2) errors.push(`Node "${n.id}" has two next nodes, so both choices need a label.`);
    n.choices.forEach((c, i) => {
      const k = i === 0 ? 'A' : 'B';
      if (!c.next) { errors.push(`Node "${n.id}" Choice ${k} has a label but no next node.`); return; }
      const t = byId.get(c.next);
      if (!t) errors.push(`Node "${n.id}" Choice ${k} points to "${c.next}", which doesn't exist (or is still Draft${graph.mode === 'real' ? ' or Sample' : ''}).`);
      else if (t.status === 'Retired') errors.push(`Node "${n.id}" Choice ${k} points to "${c.next}", which is Retired. Point it at a Ready node.`);
      if (knownTags) for (const tag of c.tags) if (!knownTags.includes(tag)) warnings.push(`Node "${n.id}" Choice ${k} has quest tag "${tag}", which the app doesn't know, so it won't lean quests.`);
      if (c.sideQuest && !n.bonusLine) warnings.push(`Node "${n.id}" Choice ${k} opens a side quest, but the row has no Side quest bonus line.`);
    });
    if (n.choices.length === 1 && (n.choices[0].label || n.choices[0].sideQuest)) warnings.push(`Node "${n.id}" has only Choice A, so it just carries on. Its label and side quest won't show.`);
  }

  // Loops
  const state = new Map();
  const loopAt = [];
  const dfs = (id, trail) => {
    state.set(id, 1);
    for (const c of byId.get(id)?.choices ?? []) {
      if (!byId.has(c.next)) continue;
      if (state.get(c.next) === 1) loopAt.push([...trail, id, c.next]);
      else if (!state.has(c.next)) dfs(c.next, [...trail, id]);
    }
    state.set(id, 2);
  };
  for (const n of ready) if (!state.has(n.id)) dfs(n.id, []);
  for (const l of loopAt) {
    const from = l.indexOf(l[l.length - 1]);
    errors.push(`There is a loop: ${l.slice(from).map((x) => `"${x}"`).join(' -> ')}. The story has to keep moving forward.`);
  }

  // Reachability
  const reach = new Set();
  const stack = graph.start ? [graph.start] : [];
  while (stack.length) {
    const id = stack.pop();
    if (reach.has(id) || !byId.has(id)) continue;
    reach.add(id);
    for (const c of byId.get(id).choices) stack.push(c.next);
  }
  for (const n of ready) if (!reach.has(n.id) && !roots.slice(1).includes(n)) errors.push(`Node "${n.id}" can't be reached from the start ("${graph.start}").`);
  for (const e of ['A', 'B']) {
    const ends = ready.filter((n) => n.ending === e);
    if (!ends.length) errors.push(`There is no Ending ${e} node.`);
    else if (!ends.some((n) => reach.has(n.id))) errors.push(`Ending ${e} ("${ends[0].id}") can't be reached from the start.`);
  }

  if (loopAt.length) return { errors, warnings, paths: [], stats: null };
  const paths = allPaths(graph).map((p) => {
    const lines = p.nodes.reduce((sum, id) => sum + (byId.get(id)?.lines.length ?? 0), 0);
    const choices = p.picks.length;
    // A line per finished step; a choice can only be made once a day.
    const days = stepsPerDay.map((per) => Math.max(Math.ceil(lines / per), choices + 1));
    return { ...p, lines, choices, days };
  });
  let stats = null;
  if (paths.length) {
    const fast = paths.map((p) => p.days[0]);
    const min = Math.min(...fast);
    const max = Math.max(...fast);
    stats = { paths: paths.length, minDays: min, maxDays: max, stepsPerDay };
    if (min > 0 && max / min > unevenRatio) warnings.push(`The paths are very uneven: the shortest takes about ${min} days and the longest about ${max} days (at ${stepsPerDay[0]} steps a day).`);
  }
  return { errors, warnings, paths, stats };
}

/** Indented text tree from the start. Shared nodes are shown once in full, then as "(see above)". */
export function outlineText(graph) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const shown = new Set();
  const out = [`Story Branches outline (${graph.mode} mode, start "${graph.start}")`, ''];
  const walk = (id, depth, via) => {
    const n = byId.get(id);
    const pad = '  '.repeat(depth);
    const tag = via ? `${via}: ` : '';
    if (!n) { out.push(`${pad}${tag}${id} (missing)`); return; }
    const end = n.ending ? ` [Ending ${n.ending}]` : '';
    if (shown.has(id)) { out.push(`${pad}${tag}${id}${end} (see above)`); return; }
    shown.add(id);
    out.push(`${pad}${tag}${id} - ${n.title || n.scene} - ${n.lines.length} lines${end}${n.sample ? ' (Sample)' : ''}`);
    if (n.choices.length === 1) walk(n.choices[0].next, depth, 'then');
    else n.choices.forEach((c, i) => {
      const k = i === 0 ? 'A' : 'B';
      const extra = [c.tags.length ? `quests: ${c.tags.join(', ')}` : '', c.sideQuest ? 'side quest' : ''].filter(Boolean).join('; ');
      walk(c.next, depth + 1, `${k} "${c.label}"${extra ? ` (${extra})` : ''}`);
    });
  };
  if (graph.start) walk(graph.start, 0, '');
  const retired = graph.nodes.filter((n) => n.status === 'Retired');
  if (retired.length) out.push('', `Retired (kept for anyone who already read them): ${retired.map((n) => n.id).join(', ')}`);
  return out.join('\n') + '\n';
}

export function outlineMermaid(graph) {
  const safe = (id) => `n_${id.replace(/[^A-Za-z0-9_]/g, '_')}`;
  const esc = (s) => String(s).replace(/"/g, "'");
  const out = ['flowchart TD'];
  for (const n of graph.nodes) {
    const label = `${n.id}: ${esc(n.title || n.scene)}${n.ending ? ` (Ending ${n.ending})` : ''}${n.status === 'Retired' ? ' (Retired)' : ''}`;
    out.push(`  ${safe(n.id)}${n.ending ? `(["${label}"])` : `["${label}"]`}`);
  }
  for (const n of graph.nodes) {
    n.choices.forEach((c, i) => {
      if (n.choices.length === 1) out.push(`  ${safe(n.id)} --> ${safe(c.next)}`);
      else out.push(`  ${safe(n.id)} -->|"${i === 0 ? 'A' : 'B'}: ${esc(c.label)}"| ${safe(c.next)}`);
    });
  }
  return out.join('\n') + '\n';
}

export function formatReport({ errors, warnings, paths, stats }, skipped) {
  const out = [];
  if (skipped) {
    if (skipped.draft.length) out.push(`Left out (Draft): ${skipped.draft.join(', ')}`);
    if (skipped.sample.length) out.push(`Left out (Sample, real mode): ${skipped.sample.join(', ')}`);
    if (skipped.blank.length) out.push(`Left out: ${skipped.blank.length} row(s) with no Node ID`);
  }
  for (const p of paths) out.push(`Path ${p.picks.join('') || '-'} to Ending ${p.ending}: ${p.nodes.length} nodes, ${p.lines} lines, ${p.choices} choices, about ${p.days[0]} days at ${stats.stepsPerDay[0]} steps a day (${p.days[1]} at ${stats.stepsPerDay[1]})`);
  if (stats) out.push(`Paths: ${stats.paths}, shortest about ${stats.minDays} days, longest about ${stats.maxDays} days.`);
  for (const w of warnings) out.push(`Warning: ${w}`);
  for (const e of errors) out.push(`Problem: ${e}`);
  if (!errors.length) out.push('No problems found.');
  return out.join('\n');
}
