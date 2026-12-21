const assert = require('node:assert/strict')
const {make, rows} = require('./dist/documents.js')
async function run() {
  const {unzipSync, strFromU8} = await import('./dist/lib/office.mjs')
  const csv = 'Name,Score\n"One, two",32\nTest,44'
  assert.deepEqual(rows(csv)[1], ['One, two', '32'])
  for (const [kind, ext, entry] of [
    ['PowerPoint', 'pptx', 'ppt/slides/slide1.xml'],
    ['Word', 'docx', 'word/document.xml'],
    ['Excel', 'xlsx', 'xl/sharedStrings.xml']
  ]) {
    const content = kind === 'Excel' ? csv : 'Opening\nFirst line\n\nDetails\nSecond line'
    const [blob, format] = await make(kind, 'Orbit demo', content)
    assert.equal(format, ext)
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()))
    assert.ok(files['[Content_Types].xml'])
    assert.ok(files[entry])
    assert.ok(strFromU8(files[entry]).includes(kind === 'Excel' ? 'One, two' : 'Orbit demo'))
  }
  console.log('Word, Excel and PowerPoint export tests passed')
}
run().catch(error => {console.error(error); process.exitCode = 1})
