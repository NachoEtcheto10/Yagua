'use client'
import { MapPin, Trash2 } from 'lucide-react'
import { useActionState, useTransition } from 'react'
import { buttonClass } from '@/components/ui/Container'
import { changePasswordAction, deleteAddressAction, saveAddressAction, setDefaultAddressAction, updateProfileAction } from './actions'

const input = 'mt-1 h-11 w-full border border-brand-line bg-white px-3 text-[16px] outline-none focus:border-brand-ink sm:text-sm'

type AddressRow = {
  id: string
  label: string | null
  street: string
  number: string
  apartment: string | null
  city: string
  province: string
  postalCode: string
  isDefault: boolean
}

export function ProfileForm({ name, phone, hasPassword }: { name: string; phone: string; hasPassword: boolean }) {
  const [profileState, profileAction, profilePending] = useActionState(updateProfileAction, undefined)
  const [pwdState, pwdAction, pwdPending] = useActionState(changePasswordAction, undefined)

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form action={profileAction} className="space-y-4 border border-brand-line p-6">
        <h2 className="font-display text-2xl font-extrabold uppercase italic">Mis datos</h2>
        <label className="block text-sm font-semibold">
          Nombre y apellido
          <input name="name" defaultValue={name} required className={input} />
        </label>
        <label className="block text-sm font-semibold">
          Teléfono / WhatsApp
          <input name="phone" type="tel" defaultValue={phone} placeholder="+54 9 3442..." className={input} />
        </label>
        {profileState?.error && <p className="text-sm font-semibold text-brand-accent">{profileState.error}</p>}
        {profileState?.ok && <p className="text-sm font-semibold text-emerald-700">Datos actualizados.</p>}
        <button type="submit" disabled={profilePending} className={buttonClass.primary}>
          {profilePending ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </form>

      <form action={pwdAction} className="space-y-4 border border-brand-line p-6">
        <h2 className="font-display text-2xl font-extrabold uppercase italic">{hasPassword ? 'Cambiar contraseña' : 'Crear contraseña'}</h2>
        {hasPassword && (
          <label className="block text-sm font-semibold">
            Contraseña actual
            <input name="currentPassword" type="password" autoComplete="current-password" required className={input} />
          </label>
        )}
        <label className="block text-sm font-semibold">
          Nueva contraseña
          <input name="newPassword" type="password" autoComplete="new-password" minLength={8} required className={input} />
        </label>
        <label className="block text-sm font-semibold">
          Repetir nueva contraseña
          <input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required className={input} />
        </label>
        {pwdState?.error && <p className="text-sm font-semibold text-brand-accent">{pwdState.error}</p>}
        {pwdState?.ok && <p className="text-sm font-semibold text-emerald-700">Contraseña actualizada.</p>}
        <button type="submit" disabled={pwdPending} className={buttonClass.primary}>
          {pwdPending ? 'Actualizando…' : 'Actualizar contraseña'}
        </button>
      </form>
    </div>
  )
}

export function AddressesPanel({ addresses }: { addresses: AddressRow[] }) {
  const [state, action, pending] = useActionState(saveAddressAction, undefined)
  const [busy, start] = useTransition()

  return (
    <div className="space-y-8">
      {addresses.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {addresses.map((a) => (
            <li key={a.id} className="flex flex-col justify-between border border-brand-line p-5 text-sm">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <MapPin size={15} /> {a.label || 'Dirección'}
                  </p>
                  {a.isDefault && <span className="bg-brand-secondary px-2 py-0.5 text-xs font-bold uppercase">Principal</span>}
                </div>
                <p className="mt-2 text-brand-muted">
                  {a.street} {a.number}{a.apartment ? `, ${a.apartment}` : ''}<br />
                  {a.city}, {a.province} (CP {a.postalCode})
                </p>
              </div>
              <div className="mt-4 flex items-center gap-4 text-xs font-semibold">
                {!a.isDefault && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => start(() => setDefaultAddressAction(a.id))}
                    className="underline hover:text-brand-accent"
                  >
                    Usar como principal
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => start(() => deleteAddressAction(a.id))}
                  className="inline-flex items-center gap-1 text-brand-muted hover:text-brand-accent"
                >
                  <Trash2 size={13} /> Eliminar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form action={action} className="space-y-4 border border-brand-line bg-brand-mist p-6">
        <h2 className="font-display text-2xl font-extrabold uppercase italic">Agregar dirección</h2>
        <div className="grid gap-4 sm:grid-cols-6">
          <label className="block text-sm font-semibold sm:col-span-2">
            Etiqueta (opcional)
            <input name="label" placeholder="Casa, Trabajo…" className={input} />
          </label>
          <label className="block text-sm font-semibold sm:col-span-3">
            Calle
            <input name="street" required className={input} />
          </label>
          <label className="block text-sm font-semibold sm:col-span-1">
            Altura
            <input name="number" required className={input} />
          </label>
          <label className="block text-sm font-semibold sm:col-span-2">
            Piso / depto
            <input name="apartment" className={input} />
          </label>
          <label className="block text-sm font-semibold sm:col-span-2">
            Ciudad
            <input name="city" required className={input} />
          </label>
          <label className="block text-sm font-semibold sm:col-span-1">
            Provincia
            <input name="province" defaultValue="Entre Ríos" required className={input} />
          </label>
          <label className="block text-sm font-semibold sm:col-span-1">
            CP
            <input name="postalCode" inputMode="numeric" required className={input} />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="isDefault" defaultChecked={addresses.length === 0} className="accent-brand-primary" />
          Usar como dirección principal en el checkout
        </label>
        {state?.error && <p className="text-sm font-semibold text-brand-accent">{state.error}</p>}
        {state?.ok && <p className="text-sm font-semibold text-emerald-700">Dirección guardada.</p>}
        <button type="submit" disabled={pending} className={buttonClass.primary}>
          {pending ? 'Guardando…' : 'Guardar dirección'}
        </button>
      </form>
    </div>
  )
}
