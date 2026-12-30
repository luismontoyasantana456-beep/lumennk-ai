// Buscadores académicos. Todo dato bibliográfico que ve el estudiante sale de aquí, nunca del modelo.
import { XMLParser } from 'fast-xml-parser';

const UA = 'LumennkAI/1.0 (herramienta de estudio)';
const PER_SOURCE = 12;
const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const clean = (s) => s == null ? '' : String(s)
  .replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => {
    if (e[0] !== '#') return ENT[e.toLowerCase()] ?? m;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
  })
  .replace(/<\/?[a-z][^>]*>/gi, ' ').replace(/\s+/g, ' ').trim();
export const cleanDoi = (d) => clean(d).toLowerCase().replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/, '') || null;
const safeUrl = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
const person = (name) => ({ name: clean(name) });

async function http(fetchFn, url, type, signal) {
  const get = () => fetchFn(url, { headers: { 'User-Agent': UA, Accept: type }, signal: AbortSignal.any([AbortSignal.timeout(20000), ...(signal ? [signal] : [])]) });
  let res = await get();
  for (let i = 1; i <= 2 && (res.status === 429 || res.status >= 500); i++) {
    await res.body?.cancel();
    await new Promise((r) => setTimeout(r, Math.min(Number(res.headers.get('retry-after')) || i * 1.5, 5) * 1000));
    res = await get();
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return type.includes('json') ? res.json() : res.text();
}

export const SOURCES = {
  OpenAlex: async (q, { from, fetchFn, signal }) => {
    const u = new URL('https://api.openalex.org/works');
    u.searchParams.set('search', q);
    u.searchParams.set('per-page', PER_SOURCE);
    u.searchParams.set('filter', `is_retracted:false,has_abstract:true${from ? `,from_publication_date:${from}-01-01` : ''}`);
    if (process.env.OPENALEX_API_KEY) u.searchParams.set('api_key', process.env.OPENALEX_API_KEY);
    const d = await http(fetchFn, u, 'application/json', signal);
    return list(d.results).map((w) => {
      const words = [];
      for (const [word, at] of Object.entries(w.abstract_inverted_index ?? {})) for (const i of at) words[i] = word;
      return {
        title: clean(w.title), authors: list(w.authorships).map((a) => person(a.author?.display_name)), year: w.publication_year,
        date: w.publication_date, venue: clean(w.primary_location?.source?.display_name), doi: cleanDoi(w.doi), type: w.type,
        url: safeUrl(w.doi) ?? safeUrl(w.primary_location?.landing_page_url) ?? safeUrl(w.id), pdf: safeUrl(w.best_oa_location?.pdf_url ?? w.open_access?.oa_url),
        abstract: clean(words.join(' ')), citations: w.cited_by_count ?? null,
      };
    });
  },
  Crossref: async (q, { from, fetchFn, signal }) => {
    const u = new URL('https://api.crossref.org/works');
    u.searchParams.set('query.bibliographic', q);
    u.searchParams.set('rows', PER_SOURCE);
    u.searchParams.set('filter', `has-abstract:true${from ? `,from-pub-date:${from}` : ''}`);
    const d = await http(fetchFn, u, 'application/json', signal);
    return list(d.message?.items).map((w) => {
      const p = list(w.issued?.['date-parts'])[0] ?? [];
      return {
        title: clean(list(w.title)[0]), authors: list(w.author).map((a) => a.family ? { name: clean(`${a.given ?? ''} ${a.family}`), family: clean(a.family), given: clean(a.given) } : person(a.name)),
        year: p[0] ?? null, date: p.filter(Boolean).map((n) => String(n).padStart(2, '0')).join('-') || null, venue: clean(list(w['container-title'])[0] ?? w.publisher),
        volume: w.volume, issue: w.issue, pages: w.page, doi: cleanDoi(w.DOI), type: w.type, url: safeUrl(w.URL), abstract: clean(w.abstract), citations: w['is-referenced-by-count'] ?? null,
      };
    });
  },
  'Europe PMC': async (q, { from, fetchFn, signal }) => {
    const u = new URL('https://www.ebi.ac.uk/europepmc/webservices/rest/search');
    u.searchParams.set('query', `(${q.replace(/[()":]/g, ' ')}) AND HAS_ABSTRACT:Y${from ? ` AND PUB_YEAR:[${from} TO 3000]` : ''}`);
    u.searchParams.set('format', 'json'); u.searchParams.set('resultType', 'core'); u.searchParams.set('pageSize', PER_SOURCE);
    const d = await http(fetchFn, u, 'application/json', signal);
    return list(d.resultList?.result).map((w) => ({
      title: clean(w.title).replace(/\.$/, ''), authors: list(w.authorList?.author).map((a) => a.lastName ? { name: clean(`${a.firstName ?? a.initials ?? ''} ${a.lastName}`), family: clean(a.lastName), given: clean(a.firstName ?? a.initials) } : person(a.collectiveName ?? a.fullName)),
      year: Number(w.pubYear) || null, date: w.firstPublicationDate, venue: clean(w.journalInfo?.journal?.title ?? w.bookOrReportDetails?.publisher), volume: w.journalInfo?.volume, issue: w.journalInfo?.issue, pages: w.pageInfo,
      doi: cleanDoi(w.doi), type: list(w.pubTypeList?.pubType).join(', '), url: safeUrl(`https://europepmc.org/article/${w.source}/${w.id}`), abstract: clean(w.abstractText), citations: w.citedByCount ?? null,
    }));
  },
  arXiv: async (q, { fetchFn, signal }) => {
    const u = new URL('https://export.arxiv.org/api/query');
    u.searchParams.set('search_query', q.split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}-]/gu, '')).filter((w) => w.length > 2).slice(0, 4).map((w) => `all:${w}`).join(' AND '));
    u.searchParams.set('max_results', PER_SOURCE); u.searchParams.set('sortBy', 'relevance');
    const d = new XMLParser({ ignoreAttributes: false }).parse(await http(fetchFn, u, 'application/atom+xml', signal));
    return list(d.feed?.entry).filter((e) => e.id && !/api\/errors/.test(e.id)).map((e) => ({
      title: clean(e.title), authors: list(e.author).map((a) => person(a.name)), year: Number(String(e.published).slice(0, 4)) || null, date: String(e.published ?? '').slice(0, 10),
      venue: 'arXiv (preimpresión, sin revisión por pares)', type: 'preprint', doi: cleanDoi(typeof e['arxiv:doi'] === 'object' ? e['arxiv:doi']['#text'] : e['arxiv:doi']),
      url: safeUrl(String(e.id).replace(/^http:/, 'https:')), pdf: safeUrl(String(e.id).replace(/^http:/, 'https:').replace('/abs/', '/pdf/')), abstract: clean(e.summary), citations: null,
    }));
  },
  DOAJ: async (q, { fetchFn, signal }) => {
    const u = new URL(`https://doaj.org/api/search/articles/${encodeURIComponent(q.replace(/[^\p{L}\p{N}\s-]/gu, ' '))}`);
    u.searchParams.set('pageSize', PER_SOURCE);
    const d = await http(fetchFn, u, 'application/json', signal);
    return list(d.results).map(({ id, bibjson: b = {} }) => ({
      title: clean(b.title), authors: list(b.author).map((a) => person(a.name)), year: Number(b.year) || null, date: b.year ? [b.year, /^\d{1,2}$/.test(b.month) && String(b.month).padStart(2, '0')].filter(Boolean).join('-') : null,
      venue: clean(b.journal?.title), volume: b.journal?.volume, issue: b.journal?.number, pages: b.start_page ? [b.start_page, b.end_page].filter(Boolean).join('-') : undefined,
      doi: cleanDoi(list(b.identifier).find((i) => /^doi$/i.test(i.type))?.id), type: 'article', url: safeUrl(`https://doaj.org/article/${id}`), pdf: safeUrl(list(b.link).find((l) => l.type === 'fulltext')?.url), abstract: clean(b.abstract), citations: null,
    }));
  },
};

const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');

const words = (t) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]{3,}/gu) ?? [];
const STOP = new Set(['and', 'the', 'for', 'with', 'from', 'los', 'las', 'del', 'con', 'por', 'para', 'una', 'que', 'effect', 'effects', 'efecto', 'efectos']);
/** Parte de los términos de búsqueda presente en la publicación (0 a 1); el título pesa más. */
export function relevance(w, queries) {
  const stem = (x) => x.slice(0, 5), title = new Set(words(w.title).map(stem)), body = new Set(words(w.abstract).map(stem));
  return Math.max(0, ...queries.map((q) => {
    const t = [...new Set(words(q).filter((x) => !STOP.has(x)).map(stem))];
    return t.length ? t.reduce((s, x) => s + (title.has(x) ? 1 : body.has(x) ? 0.6 : 0), 0) / t.length : 0;
  }));
}

/** Fusiona duplicados (DOI o título + año) y ordena combinando la posición en cada buscador. */
export function mergeResults(batches, { from, max = 24, queries = [] } = {}) {
  const all = []; const byKey = new Map();
  for (const { source, works } of batches) works.forEach((w, rank) => {
    if (!w.title || !w.url || !w.authors.some((a) => a.name) || !w.year) return;
    if (/^\W*(retracted|retraction|withdrawn)\b/i.test(w.title) || (from && w.year < from)) return;
    if (w.abstract.length < 120) return; // sin resumen no hay contenido que respaldar
    w = { ...w, authors: w.authors.filter((a) => a.name) };
    const keys = [w.doi && `d:${w.doi}`, `t:${norm(w.title)}:${w.year}`].filter(Boolean);
    let hit = keys.map((k) => byKey.get(k)).find(Boolean);
    if (hit) {
      if (!hit.authors[0].family && w.authors[0].family) hit.authors = w.authors;
      for (const k of ['doi', 'pdf', 'venue', 'volume', 'issue', 'pages']) hit[k] ||= w[k];
      if (w.abstract.length > hit.abstract.length) hit.abstract = w.abstract;
      if (w.citations != null) hit.citations = Math.max(hit.citations ?? 0, w.citations);
      if (!hit.foundIn.includes(source)) hit.foundIn.push(source);
    } else { hit = { ...w, foundIn: [source], score: 0 }; all.push(hit); }
    hit.score += 1 / (10 + rank) + Math.min(Math.log10((w.citations ?? 0) + 1), 4) * 0.003;
    keys.forEach((k) => byKey.set(k, hit));
  });
  if (queries.length) {
    for (const w of all) { w.rel = relevance(w, queries); w.score *= w.rel ** 2; }
    const good = all.filter((w) => w.rel >= 0.55);
    if (good.length) all.splice(0, all.length, ...good); else return [];
  }
  return all.sort((a, b) => b.score - a.score).slice(0, max)
    .map(({ score, rel, ...w }) => ({ ...w, url: w.doi ? `https://doi.org/${w.doi}` : w.url }));
}

export async function searchAll(queries, opts, onStatus = () => {}) {
  const batches = [];
  await Promise.all(Object.entries(SOURCES).map(async ([source, run]) => {
    let ok = false, count = 0, reason;
    for (const q of source === 'arXiv' ? queries.slice(0, 1) : queries) {
      try { const works = await run(q, opts); batches.push({ source, works }); ok = true; count += works.length; }
      catch (e) { reason = e.name === 'TimeoutError' ? 'tardó demasiado' : /HTTP 429/.test(e.message) ? 'límite de consultas' : 'no disponible'; }
    }
    onStatus({ source, ok, count, reason });
  }));
  return mergeResults(batches, { ...opts, queries });
}

const initials = (g) => g.split(/[\s.]+/).filter(Boolean).map((p) => p.split('-').map((x) => x[0].toUpperCase() + '.').join('-')).join(' ');
/** Referencia APA 7. Si la fuente no separa apellido y nombre, se conserva el nombre tal como se publicó. */
export function apa(s) {
  const names = s.authors.map((a) => a.family ? `${a.family}${a.given ? `, ${initials(a.given)}` : ''}` : a.name);
  const who = names.length > 20 ? `${names.slice(0, 19).join(', ')}, … ${names.at(-1)}` : names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names.at(-1)}` : names[0];
  const vol = s.volume ? `, ${s.volume}${s.issue ? `(${s.issue})` : ''}` : '';
  const venue = s.venue ? ` ${s.venue}${vol}${s.pages ? `, ${s.pages}` : ''}.` : '';
  return `${who}${/\.$/.test(who) ? '' : '.'} (${s.year}). ${s.title}${/[.?!]$/.test(s.title) ? '' : '.'}${venue} ${s.url}`;
}
