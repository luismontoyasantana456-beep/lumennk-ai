// Buscadores académicos. Todo dato bibliográfico que ve el estudiante sale de aquí, nunca del modelo.
const PER_SOURCE = 10;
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
const safeUrl = (u) => { try { const x = new URL(u); return x.protocol === "https:" ? x.href : null; } catch { return null; } };
const person = (name) => ({ name: clean(name) });

const get = (base, params) => `${base}?${new URLSearchParams(params)}`;

/** Cada base: cómo se arma la consulta y cómo se lee su respuesta original (JSON). */
export const SOURCES = {
  OpenAlex: {
    url: (q, from) => get('https://api.openalex.org/works', { search: q, 'per-page': PER_SOURCE, filter: `is_retracted:false,has_abstract:true${from ? `,from_publication_date:${from}-01-01` : ''}`, select: 'id,title,doi,authorships,publication_year,publication_date,primary_location,best_oa_location,cited_by_count,abstract_inverted_index,type' }),
    parse: (d) => { return list(d.results).map((w) => {
      const words = [];
      for (const [word, at] of Object.entries(w.abstract_inverted_index ?? {})) for (const i of at) words[i] = word;
      return {
        title: clean(w.title), authors: list(w.authorships).map((a) => person(a.author?.display_name)), year: w.publication_year,
        date: w.publication_date, venue: clean(w.primary_location?.source?.display_name), doi: cleanDoi(w.doi), type: w.type,
        url: safeUrl(w.doi) ?? safeUrl(w.primary_location?.landing_page_url) ?? safeUrl(w.id), pdf: safeUrl(w.best_oa_location?.pdf_url ?? w.open_access?.oa_url),
        abstract: clean(words.join(' ')), citations: w.cited_by_count ?? null,
      };
    }); },
  },
  Crossref: {
    url: (q, from) => get('https://api.crossref.org/works', { 'query.bibliographic': q, rows: PER_SOURCE, filter: `has-abstract:true${from ? `,from-pub-date:${from}` : ''}`, select: 'DOI,title,author,issued,container-title,publisher,volume,issue,page,type,abstract,URL,is-referenced-by-count' }),
    parse: (d) => { return list(d.message?.items).map((w) => {
      const p = list(w.issued?.['date-parts'])[0] ?? [];
      return {
        title: clean(list(w.title)[0]), authors: list(w.author).map((a) => a.family ? { name: clean(`${a.given ?? ''} ${a.family}`), family: clean(a.family), given: clean(a.given) } : person(a.name)),
        year: p[0] ?? null, date: p.filter(Boolean).map((n) => String(n).padStart(2, '0')).join('-') || null, venue: clean(list(w['container-title'])[0] ?? w.publisher),
        volume: w.volume, issue: w.issue, pages: w.page, doi: cleanDoi(w.DOI), type: w.type, url: safeUrl(w.URL), abstract: clean(w.abstract), citations: w['is-referenced-by-count'] ?? null,
      };
    }); },
  },
  'Europe PMC': {
    url: (q, from) => get('https://www.ebi.ac.uk/europepmc/webservices/rest/search', { query: `(${q.replace(/[()":]/g, ' ')}) AND HAS_ABSTRACT:Y${from ? ` AND PUB_YEAR:[${from} TO 3000]` : ''}`, format: 'json', resultType: 'core', pageSize: PER_SOURCE }),
    parse: (d) => { return list(d.resultList?.result).map((w) => ({
      title: clean(w.title).replace(/\.$/, ''), authors: list(w.authorList?.author).map((a) => a.lastName ? { name: clean(`${a.firstName ?? a.initials ?? ''} ${a.lastName}`), family: clean(a.lastName), given: clean(a.firstName ?? a.initials) } : person(a.collectiveName ?? a.fullName)),
      year: Number(w.pubYear) || null, date: w.firstPublicationDate, venue: clean(w.journalInfo?.journal?.title ?? w.bookOrReportDetails?.publisher), volume: w.journalInfo?.volume, issue: w.journalInfo?.issue, pages: w.pageInfo,
      doi: cleanDoi(w.doi), type: list(w.pubTypeList?.pubType).join(', '), url: safeUrl(`https://europepmc.org/article/${w.source}/${w.id}`), abstract: clean(w.abstractText), citations: w.citedByCount ?? null,
    })); },
  },
  DOAJ: {
    url: (q) => `https://doaj.org/api/search/articles/${encodeURIComponent(q.replace(/[^\p{L}\p{N}\s-]/gu, ' '))}?pageSize=${PER_SOURCE}`,
    parse: (d) => { return list(d.results).map(({ id, bibjson: b = {} }) => ({
      title: clean(b.title), authors: list(b.author).map((a) => person(a.name)), year: Number(b.year) || null, date: b.year ? [b.year, /^\d{1,2}$/.test(b.month) && String(b.month).padStart(2, '0')].filter(Boolean).join('-') : null,
      venue: clean(b.journal?.title), volume: b.journal?.volume, issue: b.journal?.number, pages: b.start_page ? [b.start_page, b.end_page].filter(Boolean).join('-') : undefined,
      doi: cleanDoi(list(b.identifier).find((i) => /^doi$/i.test(i.type))?.id), type: 'article', url: safeUrl(`https://doaj.org/article/${id}`), pdf: safeUrl(list(b.link).find((l) => l.type === 'fulltext')?.url), abstract: clean(b.abstract), citations: null,
    })); },
  },
};

/**
 * Pide las búsquedas a través del conector TinyFish. `fetchPages(urls, signal)` devuelve [{url, text}].
 */
export async function searchAll(queries, { from, fetchPages, signal }, onStatus = () => {}) {
  const batches = [];
  await Promise.all(Object.entries(SOURCES).map(async ([source, s]) => {
    let ok = false, count = 0, reason;
    try {
      const pages = await fetchPages(queries.map((q) => s.url(q, from)), signal);
      for (const p of pages) {
        try { const works = s.parse(JSON.parse(p.text)); batches.push({ source, works }); ok = true; count += works.length; } catch { /* esa búsqueda no llegó completa */ }
      }
      if (!ok) reason = 'no disponible';
    } catch (e) { if (e.fatal || signal?.aborted) throw e; reason = 'no disponible'; }
    onStatus({ source, ok, count, reason });
  }));
  return mergeResults(batches, { from, queries });
}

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

const initials = (g) => g.split(/[\s.]+/).filter(Boolean).map((p) => p.split('-').map((x) => x[0].toUpperCase() + '.').join('-')).join(' ');
/** Referencia APA 7. Si la fuente no separa apellido y nombre, se conserva el nombre tal como se publicó. */
export function apa(s) {
  const names = s.authors.map((a) => a.family ? `${a.family}${a.given ? `, ${initials(a.given)}` : ''}` : a.name);
  const who = names.length > 20 ? `${names.slice(0, 19).join(', ')}, … ${names.at(-1)}` : names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names.at(-1)}` : names[0];
  const vol = s.volume ? `, ${s.volume}${s.issue ? `(${s.issue})` : ''}` : '';
  const venue = s.venue ? ` ${s.venue}${vol}${s.pages ? `, ${s.pages}` : ''}.` : '';
  return `${who}${/\.$/.test(who) ? '' : '.'} (${s.year}). ${s.title}${/[.?!]$/.test(s.title) ? '' : '.'}${venue} ${s.url}`;
}
