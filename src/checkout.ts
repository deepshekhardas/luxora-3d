import { cleanLines, code, type Line } from './catalog.ts'

export type Purchase = {
  action: 'buy' | 'reserve'
  white: boolean
  lines: Line[]
}
export type Attempt = Purchase & { id: string; returnTo: string }

const key = 'lx-checkout-v1'

// Keep only an unresolved purchase in this tab. Neither the room photo nor
// the presentation fragment is part of a request to the payment provider.
export function readAttempt(): Attempt | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (
      value &&
      typeof value.id === 'string' &&
      /^[a-f0-9]{16}$/.test(value.id) &&
      (value.action === 'buy' || value.action === 'reserve') &&
      typeof value.white === 'boolean' &&
      typeof value.returnTo === 'string'
    )
      return { ...value, lines: cleanLines(value.lines) }
  } catch {}
  return null
}

export function saveAttempt(attempt: Attempt | null) {
  try {
    if (attempt) sessionStorage.setItem(key, JSON.stringify(attempt))
    else sessionStorage.removeItem(key)
  } catch {
    // The studio still holds the current attempt in memory when storage is blocked.
  }
}

export function samePurchase(a: Purchase, b: Purchase) {
  return (
    a.action === b.action &&
    a.white === b.white &&
    a.lines.length === b.lines.length &&
    a.lines.every((x, i) => code(x) === code(b.lines[i]) && x.qty === b.lines[i].qty)
  )
}

export function subtractPurchase(bag: Line[], bought: Line[]) {
  const quantities = new Map(bought.map((x) => [code(x), x.qty]))
  return bag.flatMap((x) => {
    const qty = x.qty - (quantities.get(code(x)) || 0)
    return qty > 0 ? [{ ...x, qty }] : []
  })
}
