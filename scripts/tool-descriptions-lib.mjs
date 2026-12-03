// Turns Notion Toolbox rows + page bodies into the descriptions the app shows
// under "About this tool". Pure functions, no network, no AI.
// Accepts the compact fixture shape used by --from-file, or a public API page object.

function textOf(arr) {
  if (typeof arr === 'string') return arr;
  if (!Array.isArray(arr)) return '';
  return arr.map((x) => x.plain_text ?? x.text?.content ?? '').join('');
}

/** Notion-flavored body to light text: paragraphs, headings, bullets, simple emphasis. */
export function notionBodyToText(body) {
  if (!body) return '';
  let s = String(body);
  s = s.replace(/<toggle(?:\s+heading="h(\d)")?[^>]*>\s*/gi, (_, n) => (n ? `${'#'.repeat(Number(n))} ` : ''));
  s = s.replace(/<\/toggle>/gi, '\n');
  s = s.replace(/<quote[^>]*>\s*/gi, '> ');
  s = s.replace(/<\/quote>/gi, '\n');
  s = s.replace(/<p\s*\/>/gi, '');
  s = s.replace(/<p>\s*/gi, '');
  s = s.replace(/<\/p>/gi, '\n');
  s = s.replace(/<\/?i>/gi, '*');
  s = s.replace(/<\/?b>/gi, '**');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/?[a-zA-Z][^>]*>/g, '');
  s = s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  s = s.split('\n').map((l) => l.replace(/[ \t]+$/, '')).join('\n');
  s = s.replace(/\n{3,}/g, '\n\n').trim();
  return s;
}

/** Hook / outline properties plus the page body. Empty if she didn't write any of those. */
export function buildAbout({ hook, outline, content } = {}) {
  const parts = [];
  const h = String(hook ?? '').trim();
  const o = String(outline ?? '').trim();
  const body = notionBodyToText(content);
  if (h) parts.push(h);
  if (o) parts.push(o);
  if (body) parts.push(body);
  return parts.join('\n\n');
}

/** One compact fixture row or a fetch-tool result -> { id, about } when id is already known. */
export function aboutFromRow(row) {
  const hook = row.hook ?? row['Hook '] ?? textOf(row.properties?.['Hook ']?.rich_text);
  const outline = row.outline ?? row['Idea / outline'] ?? textOf(row.properties?.['Idea / outline']?.rich_text);
  let content = row.content ?? '';
  if (!content && typeof row.text === 'string') {
    const m = row.text.match(/<content>([\s\S]*?)<\/content>/);
    content = m ? m[1].trim() : '';
  }
  return buildAbout({ hook, outline, content });
}

export function buildDescriptions(rows) {
  const descriptions = {};
  for (const row of rows) {
    if (!row?.id) continue;
    descriptions[row.id] = aboutFromRow(row);
  }
  return descriptions;
}

export function buildFile(descriptions, source, syncedAt) {
  return { source, syncedAt, descriptions };
}
