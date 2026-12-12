export const fabrics = [
  {
    name: 'Ivory',
    tone: '#e5d7bf',
    type: 'Bouclé',
    fee: 0,
    words: 'cream white ivory boucle soft cosy reading cozy neutral warm cloud',
    detail:
      'A looped wool blend with a soft, irregular surface. Vacuum on low suction and blot spills.',
  },
  {
    name: 'Cognac',
    tone: '#a25b32',
    type: 'Velvet',
    fee: 120,
    words: 'brown caramel honey warm burnt orange tobacco cognac velvet autumn luxurious',
    detail:
      'A warm, dense pile with subtle changes in shade. Brush gently in the direction of the nap.',
  },
  {
    name: 'Moss',
    tone: '#747447',
    type: 'Linen',
    fee: 0,
    words: 'olive sage forest moss green linen organic natural botanical airy',
    detail: 'A dry, open weave with subtle slubs of flax. Blot with a clean cloth and air dry.',
  },
  {
    name: 'Clay',
    tone: '#a65340',
    type: 'Linen',
    fee: 0,
    words: 'red rust pink clay terracotta earth earthy linen warm',
    detail:
      'A warm terracotta linen with visible warp and weft. Keep away from direct midday sunlight.',
  },
  {
    name: 'Ink',
    tone: '#343e4b',
    type: 'Velvet',
    fee: 120,
    words: 'navy blue grey night dark black ink velvet modern',
    detail: 'A cool midnight pile with a low lustre. Brush in one direction to restore the surface.',
  },
  {
    name: 'Sand',
    tone: '#b7a38b',
    type: 'Bouclé',
    fee: 0,
    words: 'tan beige neutral sand warm boucle cream soft natural',
    detail: 'A quiet oat tone with tightly curled loops. Blot spills promptly and vacuum gently.',
  },
]
export const woods = [
  { name: 'Smoked walnut', tone: '#55321f', fee: 75 },
  { name: 'Natural oak', tone: '#b38a58', fee: 0 },
  { name: 'Black ash', tone: '#282421', fee: 95 },
]
export const pieces = [
  {
    name: 'Luma',
    title: 'Lounge chair',
    base: 1480,
    desc: 'A deep seat held in a single, soft curve.',
    story:
      'A rounded back folds into the arms and wraps around a generous seat. The low plinth gives Luma its floating silhouette.',
    fabric: 0,
    wood: 0,
    widths: [98, 108, 118],
    depth: 90,
    height: 76,
    seat: 43,
    extra: 155,
    words: 'chair lounge single armchair sofa for one reading nook bedroom library solo book compact',
    slug: 'luma',
  },
  {
    name: 'Sera',
    title: 'Curved sofa',
    base: 2840,
    desc: 'One long curve, made for company.',
    story:
      'A continuous seat follows a broad, sweeping back. The arms taper gently towards the front, leaving space to curl up together.',
    fabric: 1,
    wood: 0,
    widths: [178, 206, 232],
    depth: 96,
    height: 78,
    seat: 43,
    extra: 320,
    words: 'sofa couch loveseat two couple family guests living room seating conversation long wide',
    slug: 'sera',
  },
  {
    name: 'Mira',
    title: 'Ottoman',
    base: 580,
    desc: 'A quiet place to put your feet up.',
    story:
      'A softly domed cushion sits on a recessed timber base. Pull it up as a spare seat or pair it with your favourite chair.',
    fabric: 2,
    wood: 1,
    widths: [62, 76, 90],
    depth: 66,
    height: 40,
    seat: 40,
    extra: 95,
    words: 'ottoman footstool feet rest foot pouf bench spare stool small apartment accent compact',
    slug: 'mira',
  },
]
export type Config = { piece: number; fabric: number; wood: number; size: number }
export type Line = Config & { qty: number }
export const defaults = (piece = 0): Config => ({
  piece,
  fabric: pieces[piece].fabric,
  wood: pieces[piece].wood,
  size: 0,
})
export const code = (c: Config) => [c.piece, c.fabric, c.wood, c.size].join('-')
export const parse = (str: string) => {
  if (!/^[0-2]-[0-5]-[0-2]-[0-2]$/.test(str)) return null
  const [piece, fabric, wood, size] = str.split('-').map(Number)
  return { piece, fabric, wood, size }
}
export const dims = (c: Config) => {
  const p = pieces[c.piece]
  return [p.widths[c.size], c.piece === 2 ? Math.round(p.widths[c.size] * 0.9) : p.depth, p.height]
}
export const label = (c: Config) =>
  pieces[c.piece].name +
  ' · ' +
  dims(c)[0] +
  ' cm · ' +
  fabrics[c.fabric].name +
  ' ' +
  fabrics[c.fabric].type +
  ' · ' +
  woods[c.wood].name
export const price = (c: Config) =>
  pieces[c.piece].base + pieces[c.piece].extra * c.size + fabrics[c.fabric].fee + woods[c.wood].fee
export const usd = (n: number) => '$' + n.toLocaleString('en-US')
export const subtotal = (lines: Line[]) => lines.reduce((t, c) => t + c.qty * price(c), 0)
export const total = (lines: Line[], white: boolean) => subtotal(lines) + (white ? 120 : 0)
export const initialStock = () => [8, 5, 12]
export type Order = {
  id: string
  lines: Line[]
  white: boolean
  amount: number
  status: 'Pending' | 'Confirmed' | 'In production' | 'Dispatched' | 'Delivered' | 'Cancelled'
  created: number
  method: 'Demo' | 'Stripe test'
  checkout?: string
}
export type Store = { stock: number[]; orders: Order[]; version: number }
export const initial = (): Store => ({ stock: initialStock(), orders: [], version: 0 })
export function cleanLines(lines: unknown): Line[] {
  if (!Array.isArray(lines) || !lines.length || lines.length > 18)
    throw Error('Choose between 1 and 18 designs.')
  const seen = new Set()
  return lines.map((x) => {
    if (
      !x ||
      typeof x !== 'object' ||
      ![x.piece, x.fabric, x.wood, x.size, x.qty].every(Number.isInteger)
    )
      throw Error('Please check the item details.')
    const id = code(x),
      item = parse(id)
    if (!item || seen.has(id) || x.qty < 1 || x.qty > 12)
      throw Error('Check your selections and quantities.')
    seen.add(id)
    return { ...item, qty: x.qty }
  })
}
export const nextStage = {
  Confirmed: 'In production',
  'In production': 'Dispatched',
  Dispatched: 'Delivered',
} as const
export function change(store: Store, request: Record<string, unknown>, now = Date.now()): Store {
  const { action, id } = request
  const orders = store.orders.map((o) => ({ ...o })),
    stock = store.stock.slice()
  const finish = () => ({ orders, stock, version: store.version + 1 })
  if (action === 'restock') {
    const i = request.piece
    if (typeof i !== 'number' || !Number.isInteger(i) || !pieces[i] || stock[i] >= 24)
      throw Error('Stock limit reached.')
    stock[i]++
    return finish()
  }
  if (typeof id !== 'string' || !/^[a-f0-9]{16}$/.test(id)) throw Error('Invalid order reference.')
  const order = orders.find((o) => o.id === id)
  if (action === 'buy' || action === 'reserve') {
    const lines = cleanLines(request.lines),
      white = request.white === true
    if (order) {
      // JSONB can reorder object keys. Compare the actual options and quantities.
      if (
        order.method !== (action === 'reserve' ? 'Stripe test' : 'Demo') ||
        order.white !== white ||
        lines.length !== order.lines.length ||
        lines.some((l, i) => code(l) !== code(order.lines[i]) || l.qty !== order.lines[i].qty)
      )
        throw Error('This reference is already in use.')
      return store
    }
    for (const l of lines) {
      stock[l.piece] -= l.qty
      if (stock[l.piece] < 0)
        throw Error('Insufficient ' + pieces[l.piece].name + ' stock. Please adjust your bag.')
    }
    if (orders.length >= 40)
      throw Error('Your demo order history is full. Start a fresh demo from Orders.')
    const test = action === 'reserve'
    orders.unshift({
      id,
      lines,
      white,
      created: now,
      amount: total(lines, white),
      method: test ? 'Stripe test' : 'Demo',
      status: test ? 'Pending' : 'Confirmed',
    })
    return finish()
  }
  if (!order) throw Error('Order not found.')
  if (action === 'settle' && order.method === 'Stripe test') {
    if (order.status !== 'Pending') return store
    if (request.paid === true && request.cents === 100 * order.amount) {
      order.status = 'Confirmed'
      return finish()
    }
    if (request.expired !== true) throw Error('Payment has not settled yet.')
  } else if (action === 'advance' && Object.hasOwn(nextStage, order.status)) {
    order.status = nextStage[order.status as keyof typeof nextStage]
    return finish()
  } else if (action !== 'cancel' || order.status !== 'Confirmed' || order.method !== 'Demo')
    throw Error('This order cannot be changed.')
  order.status = 'Cancelled'
  for (const l of order.lines) stock[l.piece] += l.qty
  return finish()
}
