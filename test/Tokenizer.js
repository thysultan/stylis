import {tokenize, alloc, dealloc, next, prev, position, line, column} from "../index.js"

describe('Tokenizer', () => {
  test('tokenize', () => {
    expect(tokenize(`h1 h2 (h1 h2) 1 / 3 * 2 + 1 [1 2] "1 2" a`)).to.deep.equal([
      'h1', ' ', 'h2', ' ', '(h1 h2)', ' ', '1', ' ', '/', ' ', '3', ' ', '*', ' ', '2', ' ', '+', ' ', '1', ' ', '[1 2]', ' ', '"1 2"', ' ', 'a'
    ])

    expect(tokenize(`:global([data-popper-placement^='top'])`)).to.deep.equal([
      `:`, `global`, `([data-popper-placement^='top'])`
    ])
  })

  test('prev undoes next', () => {
    const cursor = () => ({position, line, column})
    const value = 'ab\n\ncd\n'

    alloc(value)

    // the last two reads are past the end
    for (let i = 0; i < value.length + 2; i++) {
      const before = cursor()

      next()
      prev()
      expect(cursor()).to.deep.equal(before)
      next()
    }

    dealloc()
  })
})
