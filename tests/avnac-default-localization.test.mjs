import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
const source = readFileSync(new URL('../node_modules/@venmail/avnac-vue/src/lib/avnac-localize-defaults.ts', import.meta.url), 'utf8')
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText
const { localizeChartDefaults, localizeDiagramDefaults, localizeInfographicDefaults } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`)

const translate = (key, fallback, params) => `${key}:${params?.number ?? params?.letter ?? fallback}`

test('localizes new chart defaults without mutating original data', () => {
  const original = { type:'bar', labels:['Jan', 'Segment A', 'Speed', 'Custom'], series:[{name:'Series 1',data:[1,2,3,4]}], options:{} }
  const result = localizeChartDefaults(original, translate, 'ar')
  assert.equal(result.labels[0], new Intl.DateTimeFormat('ar', {month:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2024,0,1))))
  assert.deepEqual(result.labels.slice(1), ['segment_letter:A', 'speed:Speed', 'Custom'])
  assert.equal(result.series[0].name, 'series_number:1')
  assert.equal(original.labels[0], 'Jan')
  assert.equal(original.series[0].name, 'Series 1')
})

test('localizes new diagram and infographic defaults without touching unknown or original labels', () => {
  const diagram = { type:'flowchart',nodes:[{label:'Start'},{label:'Custom'}],edges:[] }
  const infographic = { template:'pyramid',items:[{label:'Step 1',sublabel:'Description here'},{label:'Custom'}],options:{} }
  assert.deepEqual(localizeDiagramDefaults(diagram,translate).nodes.map(n=>n.label), ['start:Start','Custom'])
  const result = localizeInfographicDefaults(infographic,translate)
  assert.equal(result.items[0].label, 'step_number:1')
  assert.equal(result.items[0].sublabel, 'description_here:Description here')
  assert.equal(result.items[1].label, 'Custom')
  assert.equal(infographic.items[0].label, 'Step 1')
})
