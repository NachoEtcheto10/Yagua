'use client'
import { CheckCircle2, Plus, Trash2 } from 'lucide-react'
import { useActionState, useState } from 'react'
import { buttonClass } from '@/components/ui/Container'
import { createCustomOrderAction } from './actions'

const input = 'mt-1 h-11 w-full border border-brand-line bg-white px-3 text-[16px] outline-none focus:border-brand-ink sm:text-sm'
const GARMENTS = ['Camiseta', 'Musculosa', 'Remera técnica', 'Chomba', 'Conjunto completo'] as const
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '4', '6', '8', '10', '12', '14'] as const

type PlayerRow = { name: string; number: string; size: string }

export function CustomOrderForm({ canUploadLogo }: { canUploadLogo: boolean }) {
  const [state, action, pending] = useActionState(createCustomOrderAction, undefined)
  const [primary, setPrimary] = useState('#1b181c')
  const [secondary, setSecondary] = useState('#d8ef36')
  const [quantity, setQuantity] = useState(15)
  const [players, setPlayers] = useState<PlayerRow[]>([{ name: '', number: '', size: 'M' }])

  if (state?.ok) {
    return (
      <div className="border-2 border-brand-ink bg-brand-mist p-8 text-center">
        <CheckCircle2 size={44} className="mx-auto text-brand-secondary" />
        <h3 className="mt-3 font-display text-3xl font-black uppercase italic">¡Solicitud enviada!</h3>
        <p className="mt-2 text-sm text-brand-muted">
          Recibimos tu pedido de presupuesto y ya está cargado en nuestro sistema. Te contactamos a la brevedad por WhatsApp o e-mail con la cotización.
        </p>
      </div>
    )
  }

  const discountLabel = quantity >= 40 ? '25% OFF por volumen' : quantity >= 20 ? '15% OFF por volumen' : 'Precio de lista (desde 10 prendas)'

  return (
    <form action={action} className="space-y-6 border-2 border-brand-ink bg-white p-6 sm:p-8">
      <input type="hidden" name="playersJson" value={JSON.stringify(players.filter((p) => p.name.trim() || p.number.trim()))} />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Nombre del equipo / club / empresa
          <input name="teamName" required placeholder="Ej. Club Parque Sur" className={input} />
        </label>
        <label className="block text-sm font-semibold">
          Tu nombre y apellido
          <input name="contactName" required className={input} />
        </label>
        <label className="block text-sm font-semibold">
          E-mail
          <input name="email" type="email" required className={input} />
        </label>
        <label className="block text-sm font-semibold">
          Teléfono / WhatsApp
          <input name="phone" type="tel" required placeholder="+54 9 3442..." className={input} />
        </label>
        <label className="block text-sm font-semibold">
          Tipo de prenda
          <select name="garment" defaultValue="Camiseta" className={input}>
            {GARMENTS.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Cantidad aproximada (mín. 10)
          <input
            name="quantity"
            type="number"
            min={10}
            max={1000}
            value={quantity}
            onChange={(e) => setQuantity(Math.max(10, Number(e.target.value) || 10))}
            required
            className={input}
          />
          <span className="mt-1 block text-xs font-normal text-brand-muted">{discountLabel}</span>
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block text-sm font-semibold">
          Color principal
          <div className="mt-1 flex items-center gap-2">
            <input name="primaryColor" type="color" value={primary} onChange={(e) => setPrimary(e.target.value)} className="h-11 w-14 cursor-pointer border border-brand-line p-1" />
            <span className="font-mono text-xs text-brand-muted">{primary}</span>
          </div>
        </label>
        <label className="block text-sm font-semibold">
          Color secundario
          <div className="mt-1 flex items-center gap-2">
            <input name="secondaryColor" type="color" value={secondary} onChange={(e) => setSecondary(e.target.value)} className="h-11 w-14 cursor-pointer border border-brand-line p-1" />
            <span className="font-mono text-xs text-brand-muted">{secondary}</span>
          </div>
        </label>
        {canUploadLogo && (
          <label className="block text-sm font-semibold">
            Escudo o logo (opcional)
            <input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block w-full text-xs" />
          </label>
        )}
      </div>

      {/* Lista opcional de jugadores */}
      <div className="border-t border-brand-line pt-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold">Lista de jugadores (opcional)</p>
            <p className="text-xs text-brand-muted">Si ya tenés nombres, números y talles, cargalos acá. Si no, lo definimos después.</p>
          </div>
          <button
            type="button"
            onClick={() => setPlayers((p) => [...p, { name: '', number: '', size: 'M' }])}
            className="inline-flex items-center gap-1 border border-brand-ink px-3 py-1.5 text-xs font-semibold hover:bg-brand-ink hover:text-white"
          >
            <Plus size={14} /> Agregar jugador
          </button>
        </div>
        <div className="mt-3 space-y-2">
          {players.map((p, idx) => (
            <div key={idx} className="grid grid-cols-[1fr_80px_88px_36px] gap-2">
              <input
                value={p.name}
                onChange={(e) => setPlayers((arr) => arr.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))}
                placeholder="Nombre / Apellido"
                className="h-10 border border-brand-line px-2.5 text-sm"
              />
              <input
                value={p.number}
                onChange={(e) => setPlayers((arr) => arr.map((x, i) => (i === idx ? { ...x, number: e.target.value } : x)))}
                placeholder="N°"
                className="h-10 border border-brand-line px-2.5 text-sm"
              />
              <select
                value={p.size}
                onChange={(e) => setPlayers((arr) => arr.map((x, i) => (i === idx ? { ...x, size: e.target.value } : x)))}
                className="h-10 border border-brand-line bg-white px-2 text-sm"
              >
                {SIZES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <button
                type="button"
                aria-label="Quitar fila"
                onClick={() => setPlayers((arr) => (arr.length > 1 ? arr.filter((_, i) => i !== idx) : [{ name: '', number: '', size: 'M' }]))}
                className="grid h-10 place-items-center border border-brand-line text-brand-muted hover:border-brand-ink hover:text-brand-accent"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <label className="block text-sm font-semibold">
        Detalles adicionales (sponsors, fecha límite, tipo de cuello, etc.)
        <textarea name="notes" rows={3} maxLength={1000} className="mt-1 w-full border border-brand-line p-3 text-sm outline-none focus:border-brand-ink" />
      </label>

      {state?.error && <p role="alert" className="text-sm font-semibold text-brand-accent">{state.error}</p>}

      <button type="submit" disabled={pending} className={buttonClass.primary}>
        {pending ? 'Enviando solicitud…' : 'Pedir presupuesto online'}
      </button>
    </form>
  )
}
