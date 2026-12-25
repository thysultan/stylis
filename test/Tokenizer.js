import {tokenize} from "../index.js"

describe('Tokenizer', () => {
  test('tokenize', () => {
    expect(tokenize(`h1 h2 (h1 h2) 1 / 3 * 2 + 1 [1 2] "1 2" a`)).to.deep.equal([
      'h1', ' ', 'h2', ' ', '(h1 h2)', ' ', '1', ' ', '/', ' ', '3', ' ', '*', ' ', '2', ' ', '+', ' ', '1', ' ', '[1 2]', ' ', '"1 2"', ' ', 'a'
    ])

    expect(tokenize(`:global([data-popper-placement^='top'])`)).to.deep.equal([
      `:`, `global`, `([data-popper-placement^='top'])`
    ])
  })

  test('tokenize escapes', () => {
    expect(tokenize(String.raw`.a\:b .c`)).to.deep.equal([String.raw`.a\:b`, ' ', '.c'])
    expect(tokenize(String.raw`.w-\[1px\]`)).to.deep.equal([String.raw`.w-\[1px\]`])
    // one whitespace after the hex digits belongs to the escape
    expect(tokenize(String.raw`.\31 a .b`)).to.deep.equal([String.raw`.\31 a`, ' ', '.b'])
    // an escape has at most six hex digits
    expect(tokenize(String.raw`.\0000311 a`)).to.deep.equal([String.raw`.\0000311`, ' ', 'a'])
  })
})
