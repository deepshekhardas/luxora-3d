import { applyEvent, verifyEvent } from '../../../server/payments'
export const runtime = 'nodejs'
export async function POST(req: Request) {
  let event
  try {
    event = verifyEvent(await req.text(), req.headers.get('stripe-signature') || '')
  } catch {
    return new Response('Invalid signature', { status: 400 })
  }
  try {
    await applyEvent(event)
    return new Response('Accepted')
  } catch {
    return new Response('Delivery pending', { status: 503 })
  }
}
