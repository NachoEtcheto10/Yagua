/**
 * Tarea programada de Netlify: cada hora llama a /api/cron/expire-orders, que cancela los pedidos
 * PENDING vencidos y devuelve el stock reservado. Reemplaza al cron de vercel.json.
 * Necesita CRON_SECRET en las variables de entorno. Sólo corre en el deploy de producción publicado.
 */
async function expireOrders() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || process.env.URL
  const secret = process.env.CRON_SECRET
  if (!base || !secret) {
    console.error('expire-orders: falta NEXT_PUBLIC_SITE_URL/URL o CRON_SECRET')
    return
  }
  const res = await fetch(`${base}/api/cron/expire-orders`, { headers: { authorization: `Bearer ${secret}` } })
  console.log('expire-orders:', res.status, await res.text())
}

export default expireOrders

export const config = { schedule: '@hourly' }
