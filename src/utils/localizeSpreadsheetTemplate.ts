import type { IVTableSheetOptions } from '@visactor/vtable-sheet'
import { t } from '@/i18n'
import { SPREADSHEET_SAMPLE_KEYS } from '@/utils/spreadsheetSampleKeys'

// This runs only when a built-in template is created. Imported and saved
// workbooks are never passed through it, and formulas and values stay intact.
export function localizeSpreadsheetTemplate(source: IVTableSheetOptions): IVTableSheetOptions {
  const copy = JSON.parse(JSON.stringify(source)) as IVTableSheetOptions
  const localize = (value: unknown): unknown => {
    if (typeof value !== 'string') return value
    // Invoice dates are generated dynamically; translate only their labels.
    const prefix = ['Date: ', 'Due Date: '].find((part) => value.startsWith(part))
    const lookup = prefix ?? value
    const key = SPREADSHEET_SAMPLE_KEYS[lookup]
    if (!key) return value
    const translated = t(key)
    if (translated === key) return value
    return prefix ? translated + value.slice(prefix.length) : translated
  }
  // A formula may depend on a sheet name or a text literal. Preserve any
  // workbook with those references as-is instead of changing its semantics.
  const formulas = (copy.sheets ?? []).flatMap((sheet) => {
    const inline = Array.isArray(sheet.data)
      ? sheet.data.flatMap((row: unknown) => Array.isArray(row) ? row : [])
        .filter((cell: unknown) => typeof cell === 'string' && cell.startsWith('='))
      : []
    return [...Object.values(sheet.formulas ?? {}), ...inline]
  }).filter((value): value is string => typeof value === 'string')
  const hasSheetReferences = formulas.some((formula) => formula.includes('!'))
  const hasTextReferences = formulas.some((formula) => formula.includes('"'))
  for (const sheet of copy.sheets ?? []) {
    if (!hasSheetReferences) sheet.sheetTitle = localize(sheet.sheetTitle) as string
    if (!hasTextReferences && Array.isArray(sheet.data)) {
      sheet.data = sheet.data.map((row: unknown) => Array.isArray(row) ? row.map(localize) : row) as typeof sheet.data
    }
  }
  return copy
}
