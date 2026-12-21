// Run the real command handlers with minimal, in-memory browser substitutes.
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const vm = require('node:vm')
const localStorage = {}
function start() {
  const element = () => ({
    value: '', textContent: '', focus() {}, append() {}, addEventListener() {}, replaceChildren() {},
    classList: {toggle() {}, remove() {}}
  })
  const nodes = new Map()
  const context = vm.createContext({
    localStorage, sessionStorage: {}, URLSearchParams, location: {search: '', hash: ''},
    document: {body: element(), createElement: element, querySelectorAll: () => []},
    $: id => {
      if (!nodes.has(id)) nodes.set(id, element())
      return nodes.get(id)
    },
    OrbitRouter: require('./dist/router.js'), icon() {},
  })
  vm.runInContext(readFileSync('./dist/app.js', 'utf8'), context)
  vm.runInContext(readFileSync('./dist/create.js', 'utf8'), context)
  return context
}
const app = start()
assert.equal(app.localAnswer('25 * 4'), '100')
assert.equal(app.localAnswer('3 / 0'), 'Undefined result.')
assert.match(app.localAnswer('Note: Check the build'), /Saved/)
assert.equal(start().readNotes()[0], 'Check the build')
const attachment = {s: 'One two\nThree four'}
assert.match(app.localAnswer('word count', attachment), /^4 words · 2 lines/)
assert.match(app.localAnswer('find: three', attachment), /2\. Three four/)
assert.match(app.localAnswer('summarize', attachment), /Local highlights/)
assert.equal(app.localAnswer('Explain a compiler'), null)
const second = start()
const original = second.readNotes()
app.saveNote('Another tab')
second.save()
assert.equal(second.readNotes()[0], 'Another tab')
assert.equal(second.removeNote(original, 0), false)
assert.equal(second.removeNote(second.readNotes(), 0), true)
assert.equal(app.readNotes()[0], 'Check the build')
assert.match(second.localAnswer('గమనిక: ప్రాజెక్ట్'), /Saved/)
assert.equal(app.readNotes()[0], 'ప్రాజెక్ట్')
const punctuation = {s: 'done!\ndone.\nReady?'}
assert.match(app.localAnswer('find: done.', punctuation), /^1 matching lines\n2\. done\./)
assert.match(app.localAnswer('వెతుకు: ?', punctuation), /^1 matching lines\n3\. Ready/)
assert.match(app.localAnswer('find:', punctuation), /search term/)
assert.match(app.localAnswer('పదాల సంఖ్య', attachment), /^4 words/)
localStorage.orbitNotes = 'invalid'
assert.equal(app.saveNote('Do not overwrite'), false)
assert.equal(localStorage.orbitNotes, 'invalid')

async function testAttachments() {
  let finish
  const slow = () => app.attachFile({name: 'slow.txt', text: () => new Promise(resolve => {finish = resolve})})
  const stale = slow()
  await app.$('composer').onsubmit({preventDefault() {}})
  assert.match(app.$('hint').textContent, /Wait/)
  assert.equal(await app.attachFile({name: 'new.txt', text: async () => 'new'}), true)
  finish('old')
  assert.equal(await stale, false)
  assert.equal(vm.runInContext('attachment.s', app), 'new')
  const cleared = slow()
  app.clearFile()
  finish('discard')
  assert.equal(await cleared, false)
  assert.equal(vm.runInContext('attachment', app), null)
  console.log('Local commands, cross-tab notes and attachment races passed')
}
testAttachments().catch(error => {console.error(error); process.exitCode = 1})
