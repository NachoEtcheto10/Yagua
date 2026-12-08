import { PrismaAdapter } from '@auth/prisma-adapter'
import bcrypt from 'bcryptjs'
import NextAuth, { type DefaultSession } from 'next-auth'
import type { Adapter } from 'next-auth/adapters'
import Credentials from 'next-auth/providers/credentials'
import Google from 'next-auth/providers/google'
import { z } from 'zod'
import { db } from './db'

declare module 'next-auth' {
  interface Session {
    user: { id: string; role: 'CUSTOMER' | 'ADMIN' } & DefaultSession['user']
  }
}

const credentialsSchema = z.object({ email: z.string().email(), password: z.string().min(1) })
const ROLE_REFRESH_MS = 5 * 60 * 1000

// Google se activa solo si están las credenciales (AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET)
export const googleEnabled = !!(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET)

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db) as Adapter,
  // JWT: necesario para el login con email y contraseña
  session: { strategy: 'jwt', maxAge: 14 * 24 * 60 * 60 },
  // Los errores (por ej. Google con un e-mail que ya tiene contraseña) vuelven al login con ?error=...
  pages: { signIn: '/ingresar', error: '/ingresar' },
  trustHost: true,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw)
        if (!parsed.success) return null
        const user = await db.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } })
        if (!user?.passwordHash) return null
        const ok = await bcrypt.compare(parsed.data.password, user.passwordHash)
        return ok ? { id: user.id, email: user.email, name: user.name } : null
      },
    }),
    // Sin allowDangerousEmailAccountLinking para evitar secuestro de cuentas sin e-mail verificado
    ...(googleEnabled ? [Google({})] : []),
  ],
  callbacks: {
    async jwt({ token, user }) {
      const now = Date.now()
      const userId = user?.id ?? token.sub
      const lastChecked = typeof token.roleCheckedAt === 'number' ? token.roleCheckedAt : 0
      if (userId && (user?.id || now - lastChecked > ROLE_REFRESH_MS)) {
        token.sub = userId
        const dbUser = await db.user.findUnique({ where: { id: userId }, select: { role: true, name: true } })
        token.role = dbUser?.role ?? 'CUSTOMER'
        if (dbUser?.name) token.name = dbUser.name
        token.roleCheckedAt = now
      }
      return token
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub
      session.user.role = token.role === 'ADMIN' ? 'ADMIN' : 'CUSTOMER'
      return session
    },
  },
})
