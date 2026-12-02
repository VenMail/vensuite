import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { build } = createRequire(require.resolve('vite'))('esbuild')
import path from 'node:path'

const result = await build({
  entryPoints: ['src/utils/slideDeckPayload.ts'], bundle: true, write: false,
  platform: 'node', format: 'esm',
  alias: { '@avnac': path.resolve('node_modules/@venmail/avnac-vue/src') },
})
const { migrateDeckPayload } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`)

const slide = (version, objects) => ({ v: 2, artboard: { width: 4000, height: 2250 }, bg: { type: 'solid', color: '#fff' }, fabric: { version, objects } })

test('restores Fabric 6 origins without changing explicit origins or the input', () => {
  const source = slide('6.6.1', [{ type: 'Textbox', left: 260, top: 680 }, { type: 'Rect', originX: 'center', originY: 'center' }])
  const [migrated] = migrateDeckPayload({ slides: [source] }).slides
  assert.deepEqual(migrated.fabric.objects.map(({ originX, originY }) => [originX, originY]), [['left', 'top'], ['center', 'center']])
  assert.equal(source.fabric.objects[0].originX, undefined)
})

test('preserves Fabric 7 defaults and keeps notes paired when invalid slides are skipped', () => {
  const result = migrateDeckPayload({ slides: [null, slide('7.4.0', [{ type: 'Rect' }])], notes: ['invalid', 'valid'] })
  assert.equal(result.slides[0].fabric.objects[0].originX, undefined)
  assert.deepEqual(result.notes, ['valid'])
  assert.equal(result.invalidSlides, 1)
})
