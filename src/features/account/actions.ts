'use server'
import bcrypt from 'bcryptjs'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { addressSchema } from '@/features/checkout/schema'

export type AccountFormState = { ok?: boolean; error?: string } | undefined

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Ingresá tu nombre').max(80),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
})

export async function updateProfileAction(_: AccountFormState, form: FormData): Promise<AccountFormState> {
  const session = await auth()
  if (!session?.user?.id) return { error: 'Iniciá sesión para guardar tus datos' }
  const parsed = profileSchema.safeParse({ name: form.get('name'), phone: form.get('phone') })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message }
  await db.user.update({
    where: { id: session.user.id },
    data: { name: parsed.data.name, phone: parsed.data.phone || null },
  })
  revalidatePath('/cuenta')
  revalidatePath('/checkout')
  return { ok: true }
}

export async function changePasswordAction(_: AccountFormState, form: FormData): Promise<AccountFormState> {
  const session = await auth()
  if (!session?.user?.id) return { error: 'Iniciá sesión para cambiar la contraseña' }
  const current = String(form.get('currentPassword') ?? '')
  const next = String(form.get('newPassword') ?? '')
  const confirm = String(form.get('confirmPassword') ?? '')
  if (next.length < 8) return { error: 'La nueva contraseña debe tener al menos 8 caracteres' }
  if (next !== confirm) return { error: 'Las contraseñas no coinciden' }

  const user = await db.user.findUnique({ where: { id: session.user.id }, select: { passwordHash: true } })
  if (user?.passwordHash) {
    const valid = await bcrypt.compare(current, user.passwordHash)
    if (!valid) return { error: 'La contraseña actual no es correcta' }
  }
  await db.user.update({ where: { id: session.user.id }, data: { passwordHash: await bcrypt.hash(next, 10) } })
  return { ok: true }
}

const fullAddressSchema = addressSchema.extend({
  label: z.string().trim().max(40).optional().or(z.literal('')),
  isDefault: z.boolean().optional(),
})

export async function saveAddressAction(_: AccountFormState, form: FormData): Promise<AccountFormState> {
  const session = await auth()
  if (!session?.user?.id) return { error: 'Iniciá sesión para guardar direcciones' }
  const parsed = fullAddressSchema.safeParse({
    label: form.get('label') ?? '',
    street: form.get('street'),
    number: form.get('number'),
    apartment: form.get('apartment') ?? '',
    city: form.get('city'),
    province: form.get('province'),
    postalCode: form.get('postalCode'),
    isDefault: form.get('isDefault') === 'on',
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Revisá la dirección' }
  const d = parsed.data
  await db.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId: session.user.id } })
    const makeDefault = d.isDefault || count === 0
    if (makeDefault) {
      await tx.address.updateMany({ where: { userId: session.user.id }, data: { isDefault: false } })
    }
    await tx.address.create({
      data: {
        userId: session.user.id,
        label: d.label || null,
        street: d.street,
        number: d.number,
        apartment: d.apartment || null,
        city: d.city,
        province: d.province,
        postalCode: d.postalCode,
        isDefault: makeDefault,
      },
    })
  })
  revalidatePath('/cuenta')
  revalidatePath('/checkout')
  return { ok: true }
}

export async function setDefaultAddressAction(addressId: string) {
  const session = await auth()
  if (!session?.user?.id) return
  await db.$transaction([
    db.address.updateMany({ where: { userId: session.user.id }, data: { isDefault: false } }),
    db.address.updateMany({ where: { id: addressId, userId: session.user.id }, data: { isDefault: true } }),
  ])
  revalidatePath('/cuenta')
  revalidatePath('/checkout')
}

export async function deleteAddressAction(addressId: string) {
  const session = await auth()
  if (!session?.user?.id) return
  await db.address.deleteMany({ where: { id: addressId, userId: session.user.id } })
  revalidatePath('/cuenta')
  revalidatePath('/checkout')
}

/** Sincroniza favoritos entre el navegador y la base cuando hay sesión iniciada */
export async function syncFavoritesAction(localSlugs: string[]): Promise<string[]> {
  const session = await auth()
  if (!session?.user?.id) return localSlugs
  const clean = localSlugs.filter((s) => /^[a-z0-9-]{1,80}$/.test(s)).slice(0, 50)
  if (clean.length) {
    const products = await db.product.findMany({ where: { slug: { in: clean }, active: true }, select: { id: true } })
    if (products.length) {
      await db.favorite.createMany({
        data: products.map((p) => ({ userId: session.user.id, productId: p.id })),
        skipDuplicates: true,
      })
    }
  }
  const rows = await db.favorite.findMany({
    where: { userId: session.user.id, product: { active: true } },
    orderBy: { createdAt: 'desc' },
    select: { product: { select: { slug: true } } },
  })
  return rows.map((r) => r.product.slug)
}

export async function toggleDbFavoriteAction(slug: string, active: boolean) {
  const session = await auth()
  if (!session?.user?.id) return
  const product = await db.product.findUnique({ where: { slug }, select: { id: true } })
  if (!product) return
  if (active) {
    await db.favorite.upsert({
      where: { userId_productId: { userId: session.user.id, productId: product.id } },
      update: {},
      create: { userId: session.user.id, productId: product.id },
    })
  } else {
    await db.favorite.deleteMany({ where: { userId: session.user.id, productId: product.id } })
  }
}
