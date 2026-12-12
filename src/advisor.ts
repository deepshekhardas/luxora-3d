import { pieces, fabrics, woods, defaults, price, usd, label, code, type Config } from './catalog.ts'
const words = (q: string): string[] =>
  q
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .match(/[a-z]+/g) || []
// TF-IDF ranking over the actual product variants. Hard constraints are applied before ranking.
const docs = pieces.flatMap((p, piece) =>
  fabrics.map((f, fabric) => ({
    piece,
    fabric,
    tokens: new Set(
      words(p.words + ' ' + p.title + ' ' + p.name + ' ' + f.words + ' ' + f.name + ' ' + f.type),
    ),
  })),
)
const idf = new Map(
  [...new Set(docs.flatMap((d) => [...d.tokens]))].map((k) => [
    k,
    Math.log(1 + docs.length / (1 + docs.filter((d) => d.tokens.has(k)).length)),
  ]),
)
export function advise(q: string, current: Config, saved: Config[]) {
  const lower = q.toLowerCase().replace(/,/g, '')
  const tokens = words(q)
  if (/\b(deliver|delivery|shipping|arrive)\b/.test(lower))
    return {
      answer:
        'Standard delivery is included. Room of choice adds $120 per order. This is a sample store and nothing ships.',
    }
  if (/\b(care|clean|wash)\b/.test(lower))
    return { answer: fabrics[current.fabric].name + ' · ' + fabrics[current.fabric].detail }
  if (/\b(size|width|depth|height|dimensions)\b/.test(lower) && !/\d/.test(lower))
    return {
      answer:
        pieces[current.piece].name +
        ' comes in widths of ' +
        pieces[current.piece].widths.join(', ') +
        ' cm. Open the design studio to check its depth and seat height.',
      design: current,
    }
  const budget = Number(
    lower
      .replace(/\d+\s*cm/g, '')
      .match(/(?:under|below|budget|less than|up to|max(?:imum)?|for)\s*\$?\s*(\d+)|\$\s*(\d+)/)
      ?.slice(1)
      .find(Boolean) ?? Infinity,
  )
  const maxWidth = Number(lower.match(/(\d+)\s*cm/)?.[1] ?? Infinity)
  const piece = pieces.findIndex((p, i) =>
    [
      p.slug,
      ...[
        ['chair', 'armchair'],
        ['sofa', 'loveseat', 'couch'],
        ['ottoman', 'footstool', 'pouf', 'stool'],
      ][i],
    ].some((n) => tokens.includes(n)),
  )
  const fabric = fabrics.findIndex((f) => tokens.includes(f.name.toLowerCase()))
  const type = fabrics.find((f) => tokens.includes(words(f.type)[0]))?.type
  const wood = woods.findIndex((w) => words(w.name).some((n) => tokens.includes(n)))
  if (
    !tokens.some((t) => idf.has(t)) &&
    budget === Infinity &&
    maxWidth === Infinity &&
    wood < 0 &&
    !/\b(suggest|recommend|match|pair|something|show)\b/.test(lower)
  )
    return {
      answer:
        'I can help with furniture, fabrics, care, sizes and delivery. Try “a green sofa under $3,000”.',
    }
  const scored = docs
    .flatMap((d) => {
      if (
        (piece >= 0 && d.piece !== piece) ||
        (fabric >= 0 && d.fabric !== fabric) ||
        (type && fabrics[d.fabric].type !== type)
      )
        return []
      const woodId =
        wood >= 0
          ? wood
          : price({ ...defaults(d.piece), fabric: d.fabric }) > budget
            ? 1
            : defaults(d.piece).wood
      const c = { ...defaults(d.piece), fabric: d.fabric, wood: woodId }
      if (price(c) > budget || pieces[d.piece].widths[0] > maxWidth) return []
      const base =
        tokens.reduce((s, w) => s + (d.tokens.has(w) ? idf.get(w) || 0 : 0), 0) /
        Math.sqrt(d.tokens.size)
      const score =
        base +
        (saved.some((item) => item.fabric === c.fabric) ? 0.09 : 0) +
        (pieces[d.piece].fabric === d.fabric ? 0.05 : 0) +
        (c.piece !== current.piece && /match|pair/.test(lower) ? 0.24 : 0)
      return [{ score, c }]
    })
    .sort((a, b) => b.score - a.score)
  if (!scored.length)
    return {
      answer: 'No design fits those limits. Try a wider space, another finish or a higher budget.',
    }
  const design = scored[0].c
  return {
    answer: label(design) + ' comes to ' + usd(price(design)) + '. ' + pieces[design.piece].desc,
    design,
  }
}
export function complement(c: Config, saved: Config[]) {
  const pair = { ...c, piece: c.piece === 2 ? 0 : 2, size: 0 }
  const other = saved.find((d) => d.piece !== c.piece && code(d) !== code(c))
  return other || pair
}
