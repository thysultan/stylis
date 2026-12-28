import {DECLARATION} from './Enum.js'
import {from, trim, strlen, append, assign} from './Utility.js'

export var line = 1
export var column = 1
export var length = 0
export var position = 0
export var character = 0
export var characters = ''

/*
One digit per ASCII character code. The lower three bits hold the type returned by token(),
0 marks the plain characters accepted by word() and @ marks the ones that are also hex digits,
stored as -8 so that their type is 0 as well. The digits come from:

Array.from({length: 128}, function (_, code) {
	var value = String.fromCharCode(code)
	if (/[\da-f]/i.test(value)) return '@' // plain hex digit
	if (/[\w#%*.-]/.test(value)) return 0 // plain
	if (/[\0\t\n\r ]/.test(value)) return 5 // whitespace
	if (/[!+,/>@~;{}]/.test(value)) return 4 // isolate and breakpoint
	if (/[:]/.test(value)) return 3 // accompanied
	if (/["'([]/.test(value)) return 2 // opening delimit
	if (/[)\]]/.test(value)) return 1 // closing delimit
	return 8
}).join('')
*/
const types = Int8Array.from('588888888558858888888888888888885420808221044004@@@@@@@@@@3488484@@@@@@00000000000000000000281808@@@@@@0000000000000000000048448', value => value < 9 ? value : -8)

/**
 * @param {string} value
 * @param {object | null} root
 * @param {object | null} parent
 * @param {string} type
 * @param {string[] | string} props
 * @param {object[] | string} children
 * @param {object[]} siblings
 * @param {number} length
 */
export const node = (value, root, parent, type, props, children, length, siblings) => {
	return {value: value, root: root, parent: parent, type: type, props: props, children: children, line: line, column: column, length: length, return: '', siblings: siblings}
}

/**
 * @param {object} root
 * @param {object} props
 * @return {object}
 */
export const copy = (root, props) => {
	return assign(node('', null, null, '', null, null, 0, root.siblings), root, {length: -root.length}, props)
}

/**
 * @param {object} root
 */
export const lift = (root) => {
	while (root.root)
		root = copy(root.root, {children: [root]})

	append(root, root.siblings)
}

/**
 * @return {number}
 */
export const char = () => {
	return character
}

/**
 * @return {number}
 */
export const next = () => {
	character = position < length ? characters.charCodeAt(position++) : 0

	if (column++, character === 10)
		column = 1, line++

	return character
}

/**
 * @return {number}
 */
export const peek = () => {
	return characters.charCodeAt(position) | 0
}

/**
 * @return {number}
 */
export const caret = () => {
	return position
}

/**
 * @param {number} begin
 * @param {number} end
 * @return {string}
 */
export const slice = (begin, end) => {
	return characters.slice(begin, end)
}

/**
 * @param {number} type
 * @return {boolean}
 */
export const word = (type) => {
	// characters outside of ASCII are plain
	return !(types[type] > 0)
}

/**
 * @param {number} index
 * @return {string}
 */
export const words = (index) => {
	var end = position

	while (end < length && word(characters.charCodeAt(end)))
		end++

	// runs never span lines
	column += end - position, character = characters.charCodeAt((position = end) - 1)

	return slice(index, end)
}

/**
 * @param {number} index
 * @return {number}
 */
const look = (index) => {
	return characters.charCodeAt(index) | 0
}

/**
 * @param {object} root
 * @param {object?} parent
 * @param {object[]} siblings
 * @return {object?}
 */
export const declare = (root, parent, siblings) => {
	var begin = position - 1
	var index = position
	var depth = 0
	var type = 0
	var value = ''

	// class and id selectors
	if (character === 46 || character === 35)
		return null

	while (word(type = look(index)))
		index++

	if (type !== 58)
		return null

	for (var colon = index, start = ++index; ; index++)
		if (!word(type = look(index)))
			switch (type) {
				// \s
				case 32:
					if (depth) break
					if (index > start)
						if (token(type = look(index + 1)) === 4) value += slice(start, index)
						else if (token(type) < 3) break
						else return null
					start = index + 1
					break
				// " '
				case 34: case 39:
					for (var quote = type; (type = look(++index)) !== quote;)
						if (!type || type === 10 || type === 92) return null
					break
				// (
				case 40: depth++
					break
				// )
				case 41: if (depth--) break
					return null
				// ! + ,
				case 33: case 43: case 44:
					if (!depth && look(index + 1) === 32) value += slice(start, ++index), start = index + 1
					break
				// ; }
				case 59: case 125:
					if (depth || !strlen(value += slice(start, index))) return null
					column += ++index - position, position = index, character = type
					return append(node(type > 59 || strlen(value) + colon + 2 < index ? slice(begin, colon + 1) + value + ';' : slice(begin, index), root, parent, DECLARATION, slice(begin, colon), value, colon - begin, siblings), siblings)
				default:
					return null
			}
}

/**
 * @param {number} type
 * @return {number}
 */
export const token = (type) => {
	return types[type] & 7
}

/**
 * @param {string} value
 * @return {any[]}
 */
export const alloc = (value) => {
	return line = column = 1, length = strlen(characters = value), position = 0, []
}

/**
 * @param {any} value
 * @return {any}
 */
export const dealloc = (value) => {
	return characters = '', value
}

/**
 * @param {number} type
 * @return {string}
 */
export const delimit = (type) => {
	return trim(slice(position - 1, delimiter(type === 91 ? type + 2 : type === 40 ? type + 1 : type)))
}

/**
 * @param {string} value
 * @return {string[]}
 */
export const tokenize = (value) => {
	return dealloc(tokenizer(alloc(value)))
}

/**
 * @param {number} type
 * @return {string}
 */
export const whitespace = (type) => {
	while (character = peek())
		if (character < 33)
			next()
		else
			break

	return token(type) > 2 || token(character) > 3 ? '' : ' '
}

/**
 * @param {string[]} children
 * @return {string[]}
 */
export const tokenizer = (children) => {
	while (next())
		switch (token(character)) {
			case 0: append(identifier(position - 1), children)
				break
			case 2: append(delimit(character), children)
				break
			default: append(from(character), children)
		}

	return children
}

/**
 * @param {number} index
 * @return {string}
 */
export const escaping = (index) => {
	var count = 7

	// up to six of 0-9 A-F a-f
	while (--count && types[peek()] < 0)
		next()

	// end the digits here, a removed comment would leave that to whatever follows it
	if (count < 6 && peek() === 47)
		return slice(index, position) + ' '

	// a character that isn't a hex digit, or the whitespace that ends the digits
	if (count === 6 || token(peek()) === 5)
		next()

	return slice(index, position)
}

/**
 * @param {number} type
 * @return {number}
 */
export const delimiter = (type) => {
	while (next())
		switch (character) {
			// ] ) " '
			case type:
				return position
			// " '
			case 34: case 39:
				if (type !== 34 && type !== 39)
					delimiter(character)
				break
			// (
			case 40:
				if (type === 41)
					delimiter(type)
				break
			// \
			case 92:
				next()
				break
		}

	return position
}

/**
 * @param {number} type
 * @param {number} index
 * @return {number}
 */
export const commenter = (type, index) => {
	while (next())
		// //
		if (type + character === 47 + 10)
			break
		// /*
		else if (type + character === 42 + 42 && peek() === 47)
			break

	return '/*' + slice(index, position - 1) + '*' + from(type === 47 ? type : next())
}

/**
 * @param {number} index
 * @return {string}
 */
export const identifier = (index) => {
	var value = ''

	// the first character has already been read
	do {
		if (character === 92)
			escaping(index)
		value = words(index)
	} while (!token(peek()) && next())

	return value
}
