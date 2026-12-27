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
    expect(tokenize(`.a\\:b .c`)).to.deep.equal([
      `.a\\:b`, ' ', '.c'
    ])

    expect(tokenize(`.w-\\[1px\\]`)).to.deep.equal([
      `.w-\\[1px\\]`
    ])

    // one whitespace after the hex digits belongs to the escape
    expect(tokenize(`.\\31 a .b`)).to.deep.equal([
      `.\\31 a`, ' ', '.b'
    ])

    // max 6 hex chars in escape sequence
    expect(tokenize(`.\\0000311 a`)).to.deep.equal([
      `.\\0000311`, ' ', 'a'
    ])
  })
})
