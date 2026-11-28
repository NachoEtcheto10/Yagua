'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/db'
import { sendCustomOrderEmails } from '@/lib/email'
import { friendlyError } from '@/lib/errors'
import { checkRateLimit } from '@/lib/rate-limit'
import { storageEnabled, uploadImage } from '@/lib/storage'

const playerSchema = z.object({
  name: z.string().trim().max(40).default(''),
  number: z.string().trim().max(10).default(''),
  size: z.string().trim().min(1).max(10),
})

const customOrderSchema = z.object({
  teamName: z.string().trim().min(2, 'Ingresá el nombre del equipo o club').max(80),
  contactName: z.string().trim().min(2, 'Ingresá tu nombre').max(80),
  email: z.string().trim().toLowerCase().email('Ingresá un e-mail válido'),
  phone: z.string().trim().min(8, 'Ingresá un teléfono / WhatsApp válido').max(30),
  garment: z.enum(['Camiseta', 'Musculosa', 'Remera técnica', 'Chomba', 'Conjunto completo']),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color principal inválido'),
  secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color secundario inválido'),
  quantity: z.coerce.number().int().min(10, 'El mínimo para personalizados es de 10 prendas').max(1000),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
})

export type CustomOrderState = { ok?: true; id?: string; error?: string } | undefined

export async function createCustomOrderAction(_: CustomOrderState, form: FormData): Promise<CustomOrderState> {
  const rl = await checkRateLimit('custom-order', { limit: 5, windowSec: 900 })
  if (!rl.ok) return { error: 'Demasiadas solicitudes seguidas. Probá de nuevo en unos minutos.' }

  const parsed = customOrderSchema.safeParse({
    teamName: form.get('teamName'),
    contactName: form.get('contactName'),
    email: form.get('email'),
    phone: form.get('phone'),
    garment: form.get('garment'),
    primaryColor: form.get('primaryColor'),
    secondaryColor: form.get('secondaryColor'),
    quantity: form.get('quantity'),
    notes: form.get('notes') ?? '',
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Revisá los datos del formulario' }

  let players: z.infer<typeof playerSchema>[] = []
  try {
    const rawPlayers = String(form.get('playersJson') ?? '[]')
    players = z.array(playerSchema).max(200).parse(JSON.parse(rawPlayers))
  } catch {
    players = []
  }

  let logoUrl: string | null = null
  const logoFile = form.get('logo')
  if (logoFile instanceof File && logoFile.size > 0 && storageEnabled) {
    try {
      logoUrl = await uploadImage(logoFile, 'custom-logos')
    } catch (e) {
      return { error: friendlyError(e, 'No pudimos subir el escudo. Probá con JPG o PNG.') }
    }
  }

  const d = parsed.data
  try {
    const created = await db.customOrder.create({
      data: {
        teamName: d.teamName,
        contactName: d.contactName,
        email: d.email,
        phone: d.phone,
        garment: d.garment,
        colors: { primary: d.primaryColor, secondary: d.secondaryColor },
        logoUrl,
        players,
        quantity: Math.max(d.quantity, players.length),
        notes: d.notes || null,
      },
    })
    void sendCustomOrderEmails({
      id: created.id,
      teamName: created.teamName,
      contactName: created.contactName,
      email: created.email,
      phone: created.phone,
      garment: created.garment,
      quantity: created.quantity,
    })
    revalidatePath('/admin', 'layout')
    return { ok: true, id: created.id }
  } catch (e) {
    console.error('createCustomOrderAction', e)
    return { error: friendlyError(e, 'No pudimos guardar tu solicitud. Probá de nuevo.') }
  }
}
