import {LAYER, COMMENT, RULESET, DECLARATION} from './Enum.js'
import {abs, charat, trim, from, sizeof, strlen, substr, append, replace} from './Utility.js'
import {node, char, next, peek, caret, word, words, alloc, dealloc, delimit, declare, whitespace, escaping, identifier, commenter, slice} from './Tokenizer.js'

/**
 * @param {string} value
 * @return {object[]}
 */
export const compile = (value) => {
	return dealloc(parse('', null, null, null, [''], value = alloc(value), 0, [0], value))
}

/**
 * @param {string} value
 * @param {object} root
 * @param {object?} parent
 * @param {string[]} rule
 * @param {string[]} rules
 * @param {string[]} rulesets
 * @param {number[]} pseudo
 * @param {number[]} points
 * @param {string[]} declarations
 * @return {object}
 */
export const parse = (value, root, parent, rule, rules, rulesets, pseudo, points, declarations) => {
	var index = 0
	var offset = 0
	var length = pseudo
	var atrule = 0
	var property = 0
	var previous = 0
	var variable = 1
	var scanning = 1
	var ampersand = 1
	var parens = 0
	var character = 0
	var type = ''
	var props = rules
	var children = rulesets
	var reference = rule
	var characters = type
	var block = null

	while (scanning || block)
		if (!scanning)
			// continue with the enclosing block
			[value, root, parent, rule, rules, rulesets, pseudo, declarations, block] = block, length = pseudo, scanning = 1
		else if (previous = character, character = next(), !parens && !strlen(characters) && word(character) && declare(rule, parent, declarations))
			// declarations closed by } end the block
			scanning = 125 - (character = char())
		else if (word(character)) {
			// custom property
			if (character === 45 && !strlen(characters) && peek() === 45)
				variable = 0
			characters += words(caret() - 1), character = char()
		} else switch (character) {
			// :
			case 58:
				length = strlen(characters += ':'), property = previous
				break
			// (
			case 40:
				if (previous != 108 && charat(characters, length - 1) == 58) parens++, characters += '('
				else characters += delimit(character)
				break
			// )
			case 41:
				parens--, characters += ')'
				break
			// " ' [
			case 34: case 39: case 91:
				characters += delimit(character)
				break
			// \t \n \r \s
			case 9: case 10: case 13: case 32:
				if (parens > 0) {
					characters += from(character)
					break
				}
				characters += whitespace(previous)
				break
			// \
			case 92:
				// an escape is part of a word
				characters += escaping(caret() - 1), character = 48
				break
			// /
			case 47:
				switch (peek()) {
					case 42: case 47:
						append(comment(commenter(next(), caret()), root, parent, declarations), declarations)
						// keep words apart, a dot only starts one when a digit follows it
						if (word(character = previous) && previous !== 46 ? peek() !== 46 ? peek() !== 35 && word(peek()) || peek() === 40 || peek() === 92 : slice(caret(), caret() + 2) >= 0 : characters && previous < 33) characters += ' '
						break
					default:
						characters += '/'
				}
				break
			// {
			case 123 * variable:
				points[index++] = strlen(characters) * ampersand
			// } ; \0
			case variable < 0 ? 0 : 125: case 59: case 0:
				if (parens > 0 && character) {
					characters += from(character)
					break
				}
				switch (character) {
					// \0 }
					case 0: case 125: scanning = 0
					// ;
					case 59 + offset: if (ampersand == -1) characters = replace(characters, /\f/g, '')
						if (property > 0 && (strlen(characters) - length || variable === 0))
							append(property > 32 ? declaration(characters + ';', rule, parent, length - 1, declarations) : declaration(replace(characters, ' ', '') + ';', rule, parent, length - 2, declarations), declarations)
						break
					// @ ;
					case 59: if (type !== LAYER) characters += ';'
					// { rule/at-rule
					default:
						append(reference = ruleset(characters, root, parent, index, offset, rules, points, type, props = [], children = [], length, rulesets), rulesets)

						if (character === 123) {
							block = [value, root, parent, rule, rules, rulesets, pseudo, declarations, block]
							declarations = children, pseudo = length, character = 0

							if (offset === 0)
								value = characters, parent = rule = reference, rules = props
							else {
								switch (atrule) {
									// c(ontainer)
									case 99:
										if (charat(characters, 3) === 110) break
									// l(ayer)
									case 108:
										if (charat(characters, 2) === 97) break
									default:
										offset = 0
									// d(ocument) m(edia) s(upports)
									case 100: case 109: case 115:
								}
								root = parent = reference, rulesets = children
								if (!offset)
									value = characters, rule = reference, rules = [''], pseudo = 0
								else if (rule)
									rule = append(ruleset(value, reference, reference, 0, 0, rules, points, type, rules, declarations = [], length, children), children)
							}
						}
				}

				index = offset = property = parens = 0, variable = ampersand = 1, type = characters = '', length = pseudo
				break
			default:
				// braces inside a custom property
				if (character === 123)
					variable--
				else if (character === 125)
					variable++

				switch (characters += from(character), character * variable) {
					// &
					case 38:
						ampersand = offset > 0 ? 1 : (characters += '\f', -1)
						break
					// ,
					case 44:
						if (parens > 0) break
						points[index++] = (strlen(characters) - 1) * ampersand, ampersand = 1
						break
					// @
					case 64:
						// -
						if (peek() === 45)
							characters += delimit(next())

						atrule = peek(), offset = length = strlen(type = characters += identifier(caret())), character++
						break
				}
		}

	return rulesets
}

/**
 * @param {string} value
 * @param {object} root
 * @param {object?} parent
 * @param {number} index
 * @param {number} offset
 * @param {string[]} rules
 * @param {number[]} points
 * @param {string} type
 * @param {string[]} props
 * @param {string[]} children
 * @param {number} length
 * @param {object[]} siblings
 * @return {object}
 */
export const ruleset = (value, root, parent, index, offset, rules, points, type, props, children, length, siblings) => {
	var post = offset - 1
	var rule = offset === 0 ? rules : ['']
	var size = sizeof(rule)

	for (var i = 0, j = 0, k = 0; i < index; ++i)
		for (var x = 0, y = substr(value, post + 1, post = abs(j = points[i])), z = value; x < size; ++x)
			if (z = trim(j > 0 ? (rule[x] && rule[x] + ' ') + y : replace(y, /&\f/g, rule[x])))
				props[k++] = z

	return node(value, root, parent, offset === 0 ? RULESET : type, props, children, length, siblings)
}

/**
 * @param {number} value
 * @param {object} root
 * @param {object?} parent
 * @param {object[]} siblings
 * @return {object}
 */
export const comment = (value, root, parent, siblings) => {
	return node(value, root, parent, COMMENT, from(char()), substr(value, 2, -2), 0, siblings)
}

/**
 * @param {string} value
 * @param {object} root
 * @param {object?} parent
 * @param {number} length
 * @param {object[]} siblings
 * @return {object}
 */
export const declaration = (value, root, parent, length, siblings) => {
	return node(value, root, parent, DECLARATION, substr(value, 0, length), substr(value, length + 1, -1), length, siblings)
}
