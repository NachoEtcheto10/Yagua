import 'server-only'
import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'

/**
 * Solo administradores. Se llama en el layout del panel Y en cada server action:
 * verifica el rol vigente contra la base para que una revocación tenga efecto inmediato.
 */
export async function requireAdmin() {
  const session = await auth()
  if (!session?.user?.id) redirect('/ingresar?volver=/admin')
  if (session.user.role !== 'ADMIN') redirect('/')
  const dbUser = await db.user.findUnique({ where: { id: session.user.id }, select: { role: true } })
  if (dbUser?.role !== 'ADMIN') redirect('/')
  return session.user
}
