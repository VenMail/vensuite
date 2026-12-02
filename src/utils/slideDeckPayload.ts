import { cloneAvnacPlain, type AvnacDocumentV1 } from '@avnac/lib/avnac-document'

export interface MigratedDeckPayload {
  slides: AvnacDocumentV1[]
  notes: string[]
  title: string
  invalidSlides: number
}

function parseRawDeckPayload(rawContent: unknown): unknown {
  if (!rawContent) return null
  if (typeof rawContent !== 'string') return rawContent
  try {
    return JSON.parse(rawContent)
  } catch {
    return null
  }
}

function isValidAvnacDocument(value: unknown): value is AvnacDocumentV1 {
  if (!value || typeof value !== 'object') return false
  const doc = value as Partial<AvnacDocumentV1>
  return (
    !!doc.artboard &&
    typeof doc.artboard.width === 'number' &&
    typeof doc.artboard.height === 'number' &&
    !!doc.fabric &&
    typeof doc.fabric === 'object'
  )
}

// Fabric 7 defaults to a centered origin; older template documents were authored
// with Fabric 6's left/top defaults but did not serialize those defaults.
function normalizeLegacyOrigins(slide: AvnacDocumentV1): AvnacDocumentV1 {
  const copy = cloneAvnacPlain(slide)
  const fabric = copy.fabric as { version?: string; objects?: Record<string, unknown>[] }
  if (!fabric.version || !/^([1-6])\./.test(fabric.version)) return copy
  const normalize = (objects: Record<string, unknown>[]) => {
    for (const object of objects) {
      object.originX ??= 'left'
      object.originY ??= 'top'
      if (Array.isArray(object.objects)) normalize(object.objects as Record<string, unknown>[])
    }
  }
  if (Array.isArray(fabric.objects)) normalize(fabric.objects)
  return copy
}

export function migrateDeckPayload(rawContent: unknown): MigratedDeckPayload {
  const fallback: MigratedDeckPayload = { slides: [], notes: [], title: '', invalidSlides: 0 }
  const parsed = parseRawDeckPayload(rawContent)
  if (!parsed || typeof parsed !== 'object') return fallback

  const payload = parsed as Record<string, unknown>
  let slidesIn: unknown[] = []
  if (Array.isArray(payload.slides)) slidesIn = payload.slides
  else if (Array.isArray(payload.documents)) slidesIn = payload.documents
  else if (Array.isArray(parsed)) slidesIn = parsed

  const slides: AvnacDocumentV1[] = []
  const notes: string[] = []
  const inputNotes = Array.isArray(payload.notes) ? payload.notes : []
  slidesIn.forEach((slide, index) => {
    if (!isValidAvnacDocument(slide)) return
    slides.push(normalizeLegacyOrigins(slide))
    notes.push(typeof inputNotes[index] === 'string' ? inputNotes[index] : '')
  })

  return {
    slides,
    notes,
    title: typeof payload.title === 'string' ? payload.title : '',
    invalidSlides: slidesIn.length - slides.length,
  }
}
