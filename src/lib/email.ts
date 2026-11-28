import 'server-only'
import { formatPrice } from './format'
import { orderResultPath } from './order-token'
import { SITE } from './site'

const RESEND_URL = 'https://api.resend.com/emails'

export function emailEnabled() {
  return !!process.env.RESEND_API_KEY
}

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function layout(title: string, bodyHtml: string) {
  return `<!doctype html>
<html lang="es-AR">
<body style="margin:0;padding:0;background:#f4f4f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1b181c;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e5e5e2;">
        <tr><td style="background:#1b181c;color:#ffffff;padding:24px 28px;">
          <strong style="font-size:22px;letter-spacing:0.12em;text-transform:uppercase;">${esc(SITE.name)}</strong>
          <div style="font-size:12px;color:#cccccc;margin-top:4px;">${esc(SITE.address)} · ${esc(SITE.city)}</div>
        </td></tr>
        <tr><td style="padding:28px;">
          <h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;">${esc(title)}</h1>
          ${bodyHtml}
        </td></tr>
        <tr><td style="padding:18px 28px;background:#f7f7f5;border-top:1px solid #e5e5e2;font-size:12px;color:#666;">
          ¿Tenés dudas? Escribinos por WhatsApp al <a href="https://wa.me/${SITE.whatsapp}" style="color:#1b181c;">${esc(SITE.whatsappDisplay)}</a>.<br/>
          ${esc(SITE.legalName)} · <a href="${SITE.url}" style="color:#1b181c;">${esc(SITE.url)}</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

async function sendEmail(opts: { to: string | string[]; subject: string; html: string; replyTo?: string }) {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[email:dry-run] to=${Array.isArray(opts.to) ? opts.to.join(',') : opts.to} | subject="${opts.subject}"`)
    }
    return { ok: false as const, skipped: true }
  }
  const from = process.env.EMAIL_FROM || `${SITE.name} <${SITE.email}>`
  try {
    const res = await fetch(RESEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: opts.to, subject: opts.subject, html: opts.html, ...(opts.replyTo && { reply_to: opts.replyTo }) }),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) {
      console.error('Resend error', res.status, await res.text())
      return { ok: false as const }
    }
    return { ok: true as const }
  } catch (e) {
    console.error('sendEmail error', e)
    return { ok: false as const }
  }
}

function adminInbox() {
  return process.env.ORDER_NOTIFY_EMAIL || SITE.email
}

type OrderEmailPayload = {
  id: string
  number: number
  channel?: string
  email: string
  customerName: string
  paymentMethod: string
  shippingMethod: string
  subtotal: number
  discount: number
  shippingCost: number
  total: number
  carrier?: string | null
  trackingCode?: string | null
  trackingUrl?: string | null
  items: { productName: string; color: string; size: string; quantity: number; unitPrice: number }[]
}

export async function sendOrderCreatedEmails(order: OrderEmailPayload) {
  const link = `${SITE.url.replace(/\/$/, '')}${orderResultPath(order.id)}`
  const rows = order.items
    .map(
      (i) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #eee;">${esc(i.productName)}<br/><span style="font-size:12px;color:#666;">${esc(i.color)} · Talle ${esc(i.size)} · x${i.quantity}</span></td><td align="right" style="padding:8px 0;border-bottom:1px solid #eee;white-space:nowrap;">${formatPrice(i.unitPrice * i.quantity)}</td></tr>`,
    )
    .join('')

  const transferBox =
    order.paymentMethod === 'BANK_TRANSFER'
      ? `<div style="margin:18px 0;padding:14px;border:2px solid #1b181c;background:#fafaf8;">
          <strong>Datos para transferir (${formatPrice(order.total)}):</strong><br/>
          ${
            SITE.bank.cbu
              ? `Titular: ${esc(SITE.bank.holder || SITE.legalName)}<br/>CBU: <code>${esc(SITE.bank.cbu)}</code>${SITE.bank.alias ? `<br/>Alias: <code>${esc(SITE.bank.alias)}</code>` : ''}`
              : `Escribinos por WhatsApp al ${esc(SITE.whatsappDisplay)} indicando el pedido #${order.number} para recibir el CBU y alias.`
          }
        </div>`
      : ''

  const body = `
    <p>¡Hola ${esc(order.customerName.split(' ')[0] || '')}!</p>
    <p>Recibimos tu pedido <strong>#${order.number}</strong>${order.channel === 'WHOLESALE' ? ' (Mayorista)' : ''}.</p>
    ${transferBox}
    <table width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;font-size:14px;">${rows}</table>
    <p style="font-size:14px;text-align:right;margin:4px 0;">Subtotal: ${formatPrice(order.subtotal)}</p>
    ${order.discount > 0 ? `<p style="font-size:14px;text-align:right;margin:4px 0;color:#c23b22;">Descuento: -${formatPrice(order.discount)}</p>` : ''}
    <p style="font-size:14px;text-align:right;margin:4px 0;">Envío: ${order.shippingCost ? formatPrice(order.shippingCost) : 'Gratis'}</p>
    <p style="font-size:17px;font-weight:700;text-align:right;margin:8px 0 20px;">Total: ${formatPrice(order.total)}</p>
    <p><a href="${link}" style="display:inline-block;background:#1b181c;color:#ffffff;padding:12px 20px;text-decoration:none;font-weight:700;">Ver mi pedido</a></p>
  `

  await Promise.all([
    sendEmail({ to: order.email, subject: `Recibimos tu pedido #${order.number} — ${SITE.name}`, html: layout(`Pedido #${order.number}`, body) }),
    sendEmail({
      to: adminInbox(),
      subject: `Nuevo pedido ${order.channel === 'WHOLESALE' ? 'mayorista ' : ''}#${order.number} (${formatPrice(order.total)})`,
      html: layout(
        `Nuevo pedido #${order.number}`,
        `<p><strong>Cliente:</strong> ${esc(order.customerName)} (${esc(order.email)})</p>
         <p><strong>Total:</strong> ${formatPrice(order.total)} · <strong>Pago:</strong> ${esc(order.paymentMethod)}</p>
         <p><a href="${SITE.url.replace(/\/$/, '')}/admin/pedidos/${order.id}" style="display:inline-block;background:#1b181c;color:#fff;padding:10px 18px;text-decoration:none;font-weight:700;">Abrir en el panel</a></p>`,
      ),
      replyTo: order.email,
    }),
  ])
}

const STATUS_COPY: Record<string, { subject: string; title: string; intro: string }> = {
  PAID: { subject: 'Pago confirmado', title: '¡Pago confirmado!', intro: 'Acreditamos el pago de tu pedido. En breve comenzamos a prepararlo.' },
  PREPARING: { subject: 'Estamos preparando tu pedido', title: 'Tu pedido está en preparación', intro: 'Ya estamos armando tus prendas para despachar o retirar.' },
  SHIPPED: { subject: '¡Tu pedido fue enviado!', title: 'Tu pedido está en camino', intro: 'Ya despachamos tu compra.' },
  READY_FOR_PICKUP: { subject: '¡Tu pedido está listo para retirar!', title: 'Listo para retirar', intro: `Ya podés pasar a buscar tu pedido por ${SITE.address} (${SITE.hours}).` },
  DELIVERED: { subject: 'Pedido entregado', title: '¡Pedido entregado!', intro: 'Esperamos que disfrutes tu compra. ¡Gracias por elegir Yaguá!' },
  CANCELLED: { subject: 'Pedido cancelado', title: 'Tu pedido fue cancelado', intro: 'Tu pedido quedó cancelado y el stock fue liberado. Si fue un error, podés volver a realizar la compra.' },
  REFUNDED: { subject: 'Pago reintegrado', title: 'Reintegramos tu pago', intro: 'Procesamos la devolución de tu compra. La acreditación depende de tu medio de pago.' },
}

export async function sendOrderStatusEmail(
  order: Pick<OrderEmailPayload, 'id' | 'number' | 'email' | 'customerName' | 'carrier' | 'trackingCode' | 'trackingUrl'>,
  status: string,
) {
  const copy = STATUS_COPY[status]
  if (!copy) return
  const link = `${SITE.url.replace(/\/$/, '')}${orderResultPath(order.id)}`
  const trackingHtml =
    status === 'SHIPPED' && (order.trackingCode || order.carrier)
      ? `<div style="margin:16px 0;padding:14px;background:#f7f7f5;border-left:4px solid #1b181c;">
          ${order.carrier ? `<strong>Correo / Transporte:</strong> ${esc(order.carrier)}<br/>` : ''}
          ${order.trackingCode ? `<strong>Código de seguimiento:</strong> <code>${esc(order.trackingCode)}</code><br/>` : ''}
          ${order.trackingUrl ? `<a href="${esc(order.trackingUrl)}" style="color:#1b181c;font-weight:700;">Seguir envío →</a>` : ''}
        </div>`
      : ''
  const html = layout(
    `${copy.title} (#${order.number})`,
    `<p>Hola ${esc(order.customerName.split(' ')[0] || '')},</p>
     <p>${esc(copy.intro)}</p>
     ${trackingHtml}
     <p style="margin-top:20px;"><a href="${link}" style="display:inline-block;background:#1b181c;color:#fff;padding:10px 18px;text-decoration:none;font-weight:700;">Ver detalle del pedido</a></p>`,
  )
  await sendEmail({ to: order.email, subject: `${copy.subject} — Pedido #${order.number} (${SITE.name})`, html })
}

export async function sendPasswordResetEmail(opts: { email: string; name?: string | null; resetUrl: string }) {
  const html = layout(
    'Recuperar contraseña',
    `<p>Hola${opts.name ? ` ${esc(opts.name.split(' ')[0])}` : ''},</p>
     <p>Recibimos un pedido para restablecer la contraseña de tu cuenta en ${esc(SITE.name)}.</p>
     <p style="margin:22px 0;"><a href="${esc(opts.resetUrl)}" style="display:inline-block;background:#1b181c;color:#fff;padding:12px 22px;text-decoration:none;font-weight:700;">Elegir nueva contraseña</a></p>
     <p style="font-size:13px;color:#666;">Este enlace vence en 1 hora y puede usarse una sola vez. Si no pediste cambiar tu contraseña, ignorá este correo.</p>`,
  )
  return sendEmail({ to: opts.email, subject: `Recuperar contraseña — ${SITE.name}`, html })
}

export async function sendWholesaleRequestAdminEmail(opts: { companyName: string; cuit: string; email: string; phone: string; city: string }) {
  const html = layout(
    'Nueva solicitud mayorista',
    `<p><strong>Empresa:</strong> ${esc(opts.companyName)} (CUIT ${esc(opts.cuit)})</p>
     <p><strong>Contacto:</strong> ${esc(opts.email)} · ${esc(opts.phone)} · ${esc(opts.city)}</p>
     <p><a href="${SITE.url.replace(/\/$/, '')}/admin/mayoristas" style="display:inline-block;background:#1b181c;color:#fff;padding:10px 18px;text-decoration:none;font-weight:700;">Revisar solicitud</a></p>`,
  )
  await sendEmail({ to: adminInbox(), subject: `Nueva solicitud mayorista: ${opts.companyName}`, html, replyTo: opts.email })
}

export async function sendWholesaleReviewedEmail(opts: { email: string; companyName: string; status: 'APPROVED' | 'REJECTED'; adminNote?: string | null }) {
  const approved = opts.status === 'APPROVED'
  const html = layout(
    approved ? '¡Tu cuenta mayorista fue aprobada!' : 'Actualización sobre tu solicitud mayorista',
    `<p>Hola ${esc(opts.companyName)},</p>
     <p>${
       approved
         ? 'Ya podés ingresar al catálogo mayorista para ver precios exclusivos y armar tu pedido.'
         : 'Por el momento no pudimos aprobar tu solicitud mayorista.'
     }</p>
     ${opts.adminNote ? `<p style="padding:12px;background:#f7f7f5;border-left:3px solid #1b181c;">${esc(opts.adminNote)}</p>` : ''}
     ${approved ? `<p style="margin-top:20px;"><a href="${SITE.url.replace(/\/$/, '')}/mayoristas/catalogo" style="display:inline-block;background:#1b181c;color:#fff;padding:12px 20px;text-decoration:none;font-weight:700;">Ir al catálogo mayorista</a></p>` : ''}`,
  )
  await sendEmail({
    to: opts.email,
    subject: approved ? `Cuenta mayorista aprobada — ${SITE.name}` : `Solicitud mayorista — ${SITE.name}`,
    html,
  })
}

export async function sendCustomOrderEmails(opts: { id: string; teamName: string; contactName: string; email: string; phone: string; garment: string; quantity: number }) {
  await Promise.all([
    sendEmail({
      to: opts.email,
      subject: `Recibimos tu pedido de presupuesto (${opts.teamName}) — ${SITE.name}`,
      html: layout(
        'Recibimos tu solicitud de personalizados',
        `<p>Hola ${esc(opts.contactName)},</p>
         <p>Recibimos tu solicitud para <strong>${esc(opts.teamName)}</strong> (${opts.quantity} × ${esc(opts.garment)}).</p>
         <p>Nuestro equipo va a revisar los detalles y te contactamos por WhatsApp o e-mail con el presupuesto.</p>`,
      ),
    }),
    sendEmail({
      to: adminInbox(),
      subject: `Nuevo pedido personalizado: ${opts.teamName} (${opts.quantity} prendas)`,
      html: layout(
        `Personalizado: ${opts.teamName}`,
        `<p><strong>Contacto:</strong> ${esc(opts.contactName)} (${esc(opts.email)} · ${esc(opts.phone)})</p>
         <p><strong>Prenda:</strong> ${esc(opts.garment)} · <strong>Cantidad:</strong> ${opts.quantity}</p>
         <p><a href="${SITE.url.replace(/\/$/, '')}/admin/personalizados" style="display:inline-block;background:#1b181c;color:#fff;padding:10px 18px;text-decoration:none;font-weight:700;">Ver en el panel</a></p>`,
      ),
      replyTo: opts.email,
    }),
  ])
}
