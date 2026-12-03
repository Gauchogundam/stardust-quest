// Turns Notion rows into the JSON the app bundles. Pure functions, no network, no AI.
// Works with two shapes: the public Notion API (data source query results) and rows
// exported through a Notion connector (flat objects with the property names as keys).

const idFromNotion = (v) => String(v || '').split('?')[0].replace(/-/g, '').split('/').pop().slice(-10);
const yes = (v) => v === true || v === '__YES__';
const textOf = (arr) => (Array.isArray(arr) ? arr.map((x) => x.plain_text ?? x.text?.content ?? '').join('') : '');

function listOf(v) {
  if (Array.isArray(v)) return v.map(String);
  if (typeof v === 'string' && v.trim().startsWith('[')) {
    try { return JSON.parse(v).map(String); } catch { return []; }
  }
  return [];
}

/** One public-API page object -> flat row. */
export function flattenApiPage(page) {
  const p = page.properties || {};
  return {
    id: idFromNotion(page.id),
    action: textOf(p.Action?.title),
    stage: p.Stage?.number ?? null,
    mode: p.Mode?.select?.name ?? '',
    feelings: (p.Feeling?.multi_select || []).map((o) => o.name),
    active: p.Active?.checkbox === true,
    order: p.Order?.number ?? 0,
    notes: textOf(p.Notes?.rich_text),
  };
}

/** One connector row -> flat row. */
export function flattenConnectorRow(r) {
  return {
    id: idFromNotion(r.url),
    action: String(r.Action ?? ''),
    stage: typeof r.Stage === 'number' ? r.Stage : r.Stage == null ? null : Number(r.Stage),
    mode: String(r.Mode ?? ''),
    feelings: listOf(r.Feeling),
    active: yes(r.Active),
    order: typeof r.Order === 'number' ? r.Order : Number(r.Order ?? 0) || 0,
    notes: String(r.Notes ?? ''),
  };
}

/** Flat rows -> the actions the app uses. Skips inactive or incomplete rows, sorts by stage then order. */
export function buildActions(flatRows) {
  const out = [];
  for (const r of flatRows) {
    const text = r.action.trim();
    if (!r.active || !text || !Number.isFinite(r.stage) || r.stage < 1) continue;
    out.push({
      id: r.id,
      text,
      stage: Math.floor(r.stage),
      mode: r.mode === 'Just this stage' ? 'stage' : 'stays',
      feelings: r.feelings.map((f) => f.trim().toLowerCase()).filter(Boolean),
      order: r.order,
    });
  }
  out.sort((a, b) => a.stage - b.stage || a.order - b.order || a.text.localeCompare(b.text));
  return out;
}

export function buildFile(actions, source, syncedAt) {
  return { source, syncedAt, actions };
}

/** Accepts the raw JSON from a file (API response or connector rows) and returns flat rows. */
export function flattenAny(raw) {
  const rows = Array.isArray(raw) ? raw : raw.results ?? [];
  return rows.map((r) => (r && r.properties ? flattenApiPage(r) : flattenConnectorRow(r)));
}
