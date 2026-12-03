/**
 * Suggest fields only from short, explicit labels near a signature label.
 * Coordinates are top-left percentages. Signer order is mapped left-to-right
 * only when the number of detected signature columns matches the signer count.
 * Suggestions must always be reviewed and saved by the sender.
 */
const labels = [
  ['signature', /^(?:signature|sign here|signature of (?:the )?(?:signer|party)|assinatura|firma|unterschrift|tanda tangan|tandatangan|pirma|توقيع|التوقيع|हस्ताक्षर|கையொப்பம்|签名|签字|签署)\s*:?$/iu],
  ['date', /^(?:date signed|signed date|date of signature|signing date|date|data da assinatura|fecha de firma|fecha de la firma|datum der unterschrift|tanggal tanda tangan|tarikh tandatangan|petsa ng paglagda|تاريخ التوقيع|हस्ताक्षर की तारीख|கையொப்ப தேதி|签署日期|签名日期)\s*:?$/iu],
  ['text', /^(?:full name|printed name|name of signer|signer name|name|nome completo|nombre completo|vollständiger name|nama lengkap|nama penuh|buong pangalan|الاسم الكامل|पूरा नाम|முழு பெயர்|姓名|全名|title or signing capacity|title|position|job title|capacity|cargo|cargo o función|titel|position im unternehmen|jabatan|tungkulin|الصفة|पद|பதவி|职位|职务)\s*:?$/iu],
  ['initials', /^(?:initials|rubrica|iniciales|initialen|inisial|initial|inisyal|الأحرف الأولى|आद्याक्षर|முதலெழுத்துகள்|首字母)\s*:?$/iu],
];

/** @param {string} value */
function classify(value) {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (!normalized || normalized.length > 60) return null;
  return labels.find(([, pattern]) => pattern.test(normalized))?.[0] || null;
}

/**
 * @param {Array<{pageIndex:number,text:string,x:number,y:number,width:number,height:number}>} items
 * @param {Array<{email:string}>} signers
 * @returns {Array<{type:'signature'|'date'|'text'|'initials',pageIndex:number,x:number,y:number,width:number,height:number,signerEmail:string,label:string,required:boolean}>}
 */
export function suggestSigningFields(items, signers) {
  if (!signers.length || signers.length > 10) return [];
  const positioned = items.filter(item => Number.isFinite(item.x) && Number.isFinite(item.y) && Number.isFinite(item.width) && item.x >= 0 && item.x <= 100 && item.y >= 0 && item.y <= 100);
  // PDF exporters may split a label into separate text runs. Join nearby runs
  // on the same baseline without joining labels across separate columns.
  const ordered = [...positioned].sort((a, b) => a.pageIndex - b.pageIndex || a.y - b.y || a.x - b.x);
  const joined = [];
  for (const item of ordered) {
    const previous = joined[joined.length - 1];
    const gap = previous && item.x - (previous.x + previous.width);
    if (previous && previous.pageIndex === item.pageIndex && Math.abs(previous.y - item.y) < 0.6 && gap >= -0.2 && gap < 1.2 && item.x + item.width - previous.x < 25) {
      previous.text += ` ${item.text}`;
      previous.width = item.x + item.width - previous.x;
      previous.height = Math.max(previous.height, item.height);
    } else joined.push({ ...item });
  }
  const groupedLabels = joined.filter(item => classify(item.text));
  const standalone = positioned.filter(item => !groupedLabels.some(group =>
    group.pageIndex === item.pageIndex && Math.abs(group.y - item.y) < 0.6 &&
    item.x >= group.x - 0.2 && item.x + item.width <= group.x + group.width + 0.2));
  const candidates = [...standalone, ...groupedLabels]
    .map(item => ({ ...item, kind: classify(item.text) })).filter(item => item.kind);
  /** @type {ReturnType<typeof suggestSigningFields>} */
  const result = [];
  for (const pageIndex of new Set(candidates.map(item => item.pageIndex))) {
    const page = candidates.filter(item => item.pageIndex === pageIndex);
    const signatures = page.filter(item => item.kind === 'signature').sort((a,b) => a.x - b.x);
    if (!signatures.length) continue;
    // Merge repeated signature labels in the same column, but do not guess
    // recipients when the layout does not contain exactly one column per signer.
    const columns = [];
    for (const sig of signatures) {
      if (!columns.some(column => Math.abs(column.x - sig.x) < 8)) columns.push(sig);
    }
    if (columns.length !== signers.length) continue;
    for (const item of page) {
      const nearest = columns.reduce((best, column, index) => Math.abs(column.x - item.x) < Math.abs(columns[best].x - item.x) ? index : best, 0);
      const anchor = columns[nearest];
      // Labels must sit in a detected column and within the signing block.
      if (Math.abs(item.x - anchor.x) > 8 || Math.abs(item.y - anchor.y) > 35) continue;
      const nextColumn = columns[nearest + 1];
      const width = Math.max(8, Math.min(28, nextColumn ? nextColumn.x - item.x - 3 : 96 - item.x));
      const height = item.kind === 'signature' ? 4.5 : 3;
      const y = Math.min(100 - height, item.y + Math.max(item.height, 1) + 0.6);
      const x = Math.min(100 - width, Math.max(0, item.x));
      if (result.some(field => field.pageIndex === pageIndex && Math.abs(field.x - x) < 1 && Math.abs(field.y - y) < 2)) continue;
      result.push({ type: /** @type {'signature'|'date'|'text'|'initials'} */ (item.kind), pageIndex, x, y, width, height, signerEmail: signers[nearest].email, label: item.text.trim(), required: item.kind === 'signature' || item.kind === 'initials' });
    }
  }
  return result;
}
