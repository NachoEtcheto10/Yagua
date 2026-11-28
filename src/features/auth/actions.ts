'use server'
import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import { AuthError } from 'next-auth'
import { z } from 'zod'
import { signIn, signOut } from '@/lib/auth'
import { db } from '@/lib/db'
import { sendPasswordResetEmail } from '@/lib/email'
import { checkRateLimit } from '@/lib/rate-limit'
import { SITE } from '@/lib/site'

export type AuthState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string>; values?: { name?: string; email?: string } } | undefined

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Ingresá tu nombre'),
  email: z.string().trim().toLowerCase().email('E-mail inválido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
})

function safeRedirect(to: FormDataEntryValue | null) {
  const s = typeof to === 'string' ? to : ''
  return s.startsWith('/') && !s.startsWith('//') ? s : '/cuenta'
}

export async function loginAction(_: AuthState, form: FormData): Promise<AuthState> {
  const rl = await checkRateLimit('login', { limit: 10, windowSec: 900 })
  if (!rl.ok) return { error: 'Demasiados intentos de ingreso. Esperá unos minutos y probá de nuevo.' }
  try {
    await signIn('credentials', {
      email: String(form.get('email') ?? '').trim().toLowerCase(),
      password: String(form.get('password') ?? ''),
      redirectTo: safeRedirect(form.get('redirectTo')),
    })
  } catch (e) {
    if (e instanceof AuthError) return { error: 'E-mail o contraseña incorrectos' }
    throw e // redirect de Next
  }
}

export async function registerAction(_: AuthState, form: FormData): Promise<AuthState> {
  const rl = await checkRateLimit('register', { limit: 6, windowSec: 900 })
  if (!rl.ok) return { error: 'Demasiados registros seguidos. Esperá unos minutos.' }

  const parsed = registerSchema.safeParse(Object.fromEntries(form))
  const values = { name: String(form.get('name') ?? ''), email: String(form.get('email') ?? '') }
  if (!parsed.success) {
    return { fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])), values }
  }
  const { name, email, password } = parsed.data
  const exists = await db.user.findUnique({ where: { email } })
  if (exists) return { fieldErrors: { email: 'Ya hay una cuenta con ese e-mail. Ingresá o recuperá tu contraseña.' }, values }
  await db.user.create({ data: { name, email, passwordHash: await bcrypt.hash(password, 10) } })
  try {
    await signIn('credentials', { email, password, redirectTo: safeRedirect(form.get('redirectTo')) })
  } catch (e) {
    if (e instanceof AuthError) return { error: 'La cuenta se creó, pero no pudimos iniciar sesión. Probá ingresar.' }
    throw e
  }
}

export async function requestPasswordResetAction(_: AuthState, form: FormData): Promise<AuthState> {
  const rl = await checkRateLimit('pwd-reset-req', { limit: 5, windowSec: 900 })
  if (!rl.ok) return { error: 'Demasiadas solicitudes. Esperá unos minutos y probá de nuevo.' }

  const parsed = z.string().trim().toLowerCase().email('Ingresá un e-mail válido').safeParse(form.get('email'))
  if (!parsed.success) return { error: parsed.error.issues[0]?.message }

  const email = parsed.data
  const user = await db.user.findUnique({ where: { email }, select: { id: true, name: true, email: true } })
  // Siempre respondemos éxito para no revelar si un correo existe o no en la base
  if (user) {
    const rawToken = crypto.randomBytes(32).toString('hex')
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex')
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000) // 1 hora
    await db.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } })
    const resetUrl = `${SITE.url.replace(/\/$/, '')}/recuperar/${rawToken}`
    await sendPasswordResetEmail({ email: user.email, name: user.name, resetUrl })
  }
  return { ok: true }
}

export async function resetPasswordAction(_: AuthState, form: FormData): Promise<AuthState> {
  const rl = await checkRateLimit('pwd-reset-do', { limit: 10, windowSec: 900 })
  if (!rl.ok) return { error: 'Demasiados intentos. Probá de nuevo en unos minutos.' }

  const token = String(form.get('token') ?? '')
  const password = String(form.get('password') ?? '')
  const confirm = String(form.get('confirm') ?? '')
  if (!token || token.length < 32) return { error: 'El enlace no es válido.' }
  if (password.length < 8) return { error: 'La nueva contraseña debe tener al menos 8 caracteres.' }
  if (password !== confirm) return { error: 'Las contraseñas no coinciden.' }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex')
  const record = await db.passwordResetToken.findUnique({ where: { tokenHash } })
  if (!record || record.usedAt || record.expiresAt <= new Date()) {
    return { error: 'Este enlace venció o ya fue usado. Pedí uno nuevo.' }
  }

  const hash = await bcrypt.hash(password, 10)
  const ok = await db.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    })
    if (claimed.count === 0) return false
    await tx.user.update({ where: { id: record.userId }, data: { passwordHash: hash } })
    // Invalida cualquier otro token pendiente del mismo usuario
    await tx.passwordResetToken.updateMany({
      where: { userId: record.userId, usedAt: null },
      data: { usedAt: new Date() },
    })
    return true
  })
  if (!ok) return { error: 'Este enlace venció o ya fue usado. Pedí uno nuevo.' }
  return { ok: true }
}

export async function googleLoginAction(form: FormData) {
  await signIn('google', { redirectTo: safeRedirect(form.get('redirectTo')) })
}

export async function logoutAction() {
  await signOut({ redirectTo: '/' })
}
