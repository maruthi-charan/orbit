// Run the real command handlers with minimal, in-memory browser substitutes.
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const vm = require('node:vm')
const localStorage = {}
function start() {
  const element = () => ({
    value: '', textContent: '', append() {}, addEventListener() {}, replaceChildren() {},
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
  return context
}
const app = start()
assert.equal(app.localAnswer('25 * 4'), '100')
assert.equal(app.localAnswer('3 / 0'), 'Undefined result.')
assert.match(app.localAnswer('Note: Check the build'), /Saved/)
assert.equal(vm.runInContext('notes[0]', start()), 'Check the build')
const attachment = {s: 'One two\nThree four'}
assert.match(app.localAnswer('word count', attachment), /^4 words · 2 lines/)
assert.match(app.localAnswer('find: three', attachment), /2\. Three four/)
assert.match(app.localAnswer('summarize', attachment), /Local highlights/)
assert.equal(app.localAnswer('Explain a compiler'), null)
console.log('Local command tests passed')
