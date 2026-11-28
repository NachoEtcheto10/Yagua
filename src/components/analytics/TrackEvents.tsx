'use client'
import { useEffect } from 'react'

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
    fbq?: (...args: unknown[]) => void
  }
}

export function trackAddToCart(item: { id: string; name: string; price: number; quantity: number }) {
  try {
    window.gtag?.('event', 'add_to_cart', {
      currency: 'ARS',
      value: item.price * item.quantity,
      items: [{ item_id: item.id, item_name: item.name, price: item.price, quantity: item.quantity }],
    })
    window.fbq?.('track', 'AddToCart', {
      currency: 'ARS',
      value: item.price * item.quantity,
      content_ids: [item.id],
      content_name: item.name,
      content_type: 'product',
    })
  } catch {
    /* ignore */
  }
}

export function trackBeginCheckout(total: number, count: number) {
  try {
    window.gtag?.('event', 'begin_checkout', { currency: 'ARS', value: total, num_items: count })
    window.fbq?.('track', 'InitiateCheckout', { currency: 'ARS', value: total, num_items: count })
  } catch {
    /* ignore */
  }
}

export function PurchaseTracker({ orderId, total }: { orderId: string; total: number }) {
  useEffect(() => {
    const key = `yagua-tracked-${orderId}`
    try {
      if (sessionStorage.getItem(key)) return
      sessionStorage.setItem(key, '1')
      window.gtag?.('event', 'purchase', { transaction_id: orderId, currency: 'ARS', value: total })
      window.fbq?.('track', 'Purchase', { currency: 'ARS', value: total })
    } catch {
      /* ignore */
    }
  }, [orderId, total])
  return null
}
