import 'server-only'
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import sharp from 'sharp'

/**
 * Fotos subidas desde el admin o personalizados → Neon Object Storage (bucket público "assets", ver neon.ts).
 * Credenciales y endpoint: variables STORAGE_* (o AWS_* en local).
 */
const BUCKET = 'assets'

const cfg = {
  endpoint: process.env.STORAGE_ENDPOINT_URL || process.env.AWS_ENDPOINT_URL_S3,
  accessKeyId: process.env.STORAGE_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.STORAGE_REGION || 'us-east-1',
}

export const storageEnabled = !!(cfg.endpoint && cfg.accessKeyId && cfg.secretAccessKey)

let client: S3Client | null = null
function s3() {
  client ??= new S3Client({
    endpoint: cfg.endpoint,
    region: cfg.region,
    credentials: { accessKeyId: cfg.accessKeyId!, secretAccessKey: cfg.secretAccessKey! },
    forcePathStyle: true, // Neon requiere direcciones "path-style"
  })
  return client
}

export function publicUrl(key: string) {
  return `${cfg.endpoint!.replace(/\/$/, '')}/${BUCKET}/${key}`
}

const MAX_BYTES = 12 * 1024 * 1024
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'])

/** Convierte a WebP (máx. 1600 px) y la sube con una clave nueva. Devuelve la URL pública. */
export async function uploadImage(file: File, folder: string) {
  if (!storageEnabled) throw new Error('El almacenamiento de fotos no está configurado (faltan las variables STORAGE_* de Neon).')
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error(`"${file.name}" debe ser JPG, PNG, WebP o AVIF`)
  }
  if (file.size > MAX_BYTES) throw new Error(`"${file.name}" pesa más de 12 MB`)
  const input = Buffer.from(await file.arrayBuffer())
  const body = await sharp(input, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer()
  const key = `${folder}/${crypto.randomUUID()}.webp`
  await s3().send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: 'image/webp',
      // Cada versión usa una clave nueva, así que se puede cachear para siempre
      CacheControl: 'public, max-age=31536000, immutable',
    }),
  )
  return publicUrl(key)
}

/** Elimina del bucket una imagen previamente subida (ignora URLs locales /public o errores de red). */
export async function deleteImage(url: string | null | undefined) {
  if (!url || !storageEnabled || !cfg.endpoint) return
  const prefix = `${cfg.endpoint.replace(/\/$/, '')}/${BUCKET}/`
  if (!url.startsWith(prefix)) return
  const key = url.slice(prefix.length)
  if (!key || key.includes('..')) return
  try {
    await s3().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }))
  } catch (e) {
    console.error('deleteImage', key, e)
  }
}
