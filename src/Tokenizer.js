import {DECLARATION} from './Enum.js'
import {from, trim, strlen, append, assign} from './Utility.js'

const state = {line: 1, column: 1, length: 0, position: 0, character: 0, characters: ''}

/*
One digit per ASCII character code. The lower three bits hold the type returned by token(),
the fourth bit (8) marks the plain characters accepted by word(). The digits come from:

Array.from({length: 128}, function (_, code) {
	var value = String.fromCharCode(code)
	if (/[\w#%*.-]/.test(value)) return 8 // plain
	if (/[\0\t\n\r ]/.test(value)) return 5 // whitespace
	if (/[!+,/>@~;{}]/.test(value)) return 4 // isolate and breakpoint
	if (/[:]/.test(value)) return 3 // accompanied
	if (/["'([]/.test(value)) return 2 // opening delimit
	if (/[)\]]/.test(value)) return 1 // closing delimit
	return 0
}).join('')
*/
const types = Uint8Array.from('50000000055005000000000000000000542808022184488488888888883400404888888888888888888888888882010808888888888888888888888888840440')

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
	return {value: value, root: root, parent: parent, type: type, props: props, children: children, line: state.line, column: state.column, length: length, return: '', siblings: siblings}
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
	return state.character
}

/**
 * @return {number}
 */
export const prev = () => {
	state.character = state.position > 0 ? state.characters.charCodeAt(--state.position) : 0

	if (state.column--, state.character === 10)
		state.column = 1, state.line--

	return state.character
}

/**
 * @return {number}
 */
export const next = () => {
	state.character = state.position < state.length ? state.characters.charCodeAt(state.position++) : 0

	if (state.column++, state.character === 10)
		state.column = 1, state.line++

	return state.character
}

/**
 * @return {number}
 */
export const peek = () => {
	return state.characters.charCodeAt(state.position) | 0
}

/**
 * @return {number}
 */
export const caret = () => {
	return state.position
}

/**
 * @param {number} begin
 * @param {number} end
 * @return {string}
 */
export const slice = (begin, end) => {
	return state.characters.slice(begin, end)
}

/**
 * @param {number} type
 * @return {boolean}
 */
export const word = (type) => {
	return types[type] > 7
}

/**
 * @param {number} index
 * @return {string}
 */
export const words = (index) => {
	var end = state.position

	while (end < state.length && word(state.characters.charCodeAt(end)))
		end++

	// runs never span lines
	state.column += end - state.position, state.character = state.characters.charCodeAt((state.position = end) - 1)

	return slice(index, end)
}

/**
 * @param {number} index
 * @return {number}
 */
const look = (index) => {
	return state.characters.charCodeAt(index) | 0
}

/**
 * @param {object} root
 * @param {object?} parent
 * @param {object[]} siblings
 * @return {object?}
 */
export const declare = (root, parent, siblings) => {
	var begin = state.position - 1
	var index = state.position
	var depth = 0
	var type = 0
	var value = ''

	// class and id selectors
	if (state.character === 46 || state.character === 35)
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
						else if (word(type) || token(type) === 2) break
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
					state.column += ++index - state.position, state.position = index, state.character = type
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
	return state.line = state.column = 1, state.length = strlen(state.characters = value), state.position = 0, []
}

/**
 * @param {any} value
 * @return {any}
 */
export const dealloc = (value) => {
	return state.characters = '', value
}

/**
 * @param {number} type
 * @return {string}
 */
export const delimit = (type) => {
	return trim(slice(state.position - 1, delimiter(type === 91 ? type + 2 : type === 40 ? type + 1 : type)))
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
	while (state.character = peek())
		if (state.character < 33)
			next()
		else
			break

	return token(type) > 2 || token(state.character) > 3 ? '' : ' '
}

/**
 * @param {string[]} children
 * @return {string[]}
 */
export const tokenizer = (children) => {
	while (next())
		switch (token(state.character)) {
			case 0: append(identifier(state.position - 1), children)
				break
			case 2: append(delimit(state.character), children)
				break
			default: append(from(state.character), children)
		}

	return children
}

/**
 * @param {number} index
 * @param {number} count
 * @return {string}
 */
export const escaping = (index, count) => {
	while (--count && next())
		// not 0-9 A-F a-f
		if (state.character < 48 || state.character > 102 || (state.character > 57 && state.character < 65) || (state.character > 70 && state.character < 97))
			break

	return slice(index, caret() + (count < 6 && peek() == 32 && next() == 32))
}

/**
 * @param {number} type
 * @return {number}
 */
export const delimiter = (type) => {
	while (next())
		switch (state.character) {
			// ] ) " '
			case type:
				return state.position
			// " '
			case 34: case 39:
				if (type !== 34 && type !== 39)
					delimiter(state.character)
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

	return state.position
}

/**
 * @param {number} type
 * @param {number} index
 * @return {number}
 */
export const commenter = (type, index) => {
	while (next())
		// //
		if (type + state.character === 47 + 10)
			break
		// /*
		else if (type + state.character === 42 + 42 && peek() === 47)
			break

	return '/*' + slice(index, state.position - 1) + '*' + from(type === 47 ? type : next())
}

/**
 * @param {number} index
 * @return {string}
 */
export const identifier = (index) => {
	while (!token(peek()))
		next()

	return slice(index, state.position)
}
