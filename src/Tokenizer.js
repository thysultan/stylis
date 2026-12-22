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
var types = Uint8Array.from('50000000055005000000000000000000542808022184488488888888883400404888888888888888888888888882010808888888888888888888888888840440')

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
export function node (value, root, parent, type, props, children, length, siblings) {
	return {value: value, root: root, parent: parent, type: type, props: props, children: children, line: line, column: column, length: length, return: '', siblings: siblings}
}

/**
 * @param {object} root
 * @param {object} props
 * @return {object}
 */
export function copy (root, props) {
	return assign(node('', null, null, '', null, null, 0, root.siblings), root, {length: -root.length}, props)
}

/**
 * @param {object} root
 */
export function lift (root) {
	while (root.root)
		root = copy(root.root, {children: [root]})

	append(root, root.siblings)
}

/**
 * @return {number}
 */
export function char () {
	return character
}

/**
 * @return {number}
 */
export function prev () {
	character = position > 0 ? characters.charCodeAt(--position) : 0

	if (column--, character === 10)
		column = 1, line--

	return character
}

/**
 * @return {number}
 */
export function next () {
	character = position < length ? characters.charCodeAt(position++) : 0

	if (column++, character === 10)
		column = 1, line++

	return character
}

/**
 * @return {number}
 */
export function peek () {
	return characters.charCodeAt(position) | 0
}

/**
 * @return {number}
 */
export function caret () {
	return position
}

/**
 * @param {number} begin
 * @param {number} end
 * @return {string}
 */
export function slice (begin, end) {
	return characters.slice(begin, end)
}

/**
 * @param {number} type
 * @return {boolean}
 */
export function word (type) {
	return types[type] > 7
}

/**
 * @param {number} index
 * @return {string}
 */
export function words (index) {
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
function look (index) {
	return characters.charCodeAt(index) | 0
}

/**
 * Whitespace inside ( ) can be significant, as in calc(1px + 2px) or :is(.a .b),
 * unless it follows ( or , or precedes ) or ,
 *
 * @param {number} before
 * @param {number} after
 * @return {boolean}
 */
function tight (before, after) {
	return before === 40 || before === 44 || after === 41 || after === 44
}

/**
 * Functions that end with l, such as url(...), keep their contents as written, except for hsl(...)
 *
 * @param {number} last
 * @param {number} penultimate
 * @return {boolean}
 */
export function verbatim (last, penultimate) {
	return last === 108 && penultimate !== 115
}

/**
 * @param {object} root
 * @param {object?} parent
 * @param {object[]} siblings
 * @return {object?}
 */
export function declare (root, parent, siblings) {
	var begin = position - 1
	var index = position
	var depth = 0
	var url = false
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
					if (depth)
						if (url || look(index + 1) === 32) return null
						else if (tight(look(index - 1), look(index + 1))) value += slice(start, index)
						else break
					else if (index > start)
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
				case 40: depth++, url = url || verbatim(look(index - 1), look(index - 2))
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
export function token (type) {
	return types[type] & 7
}

/**
 * @param {string} value
 * @return {any[]}
 */
export function alloc (value) {
	return line = column = 1, length = strlen(characters = value), position = 0, []
}

/**
 * @param {any} value
 * @return {any}
 */
export function dealloc (value) {
	return characters = '', value
}

/**
 * @param {number} type
 * @return {string}
 */
export function delimit (type) {
	return trim(slice(position - 1, delimiter(type === 91 ? type + 2 : type === 40 ? type + 1 : type)))
}

/**
 * @param {string} value
 * @return {string[]}
 */
export function tokenize (value) {
	return dealloc(tokenizer(alloc(value)))
}

/**
 * @param {number} type
 * @param {number} parens
 * @return {string}
 */
export function whitespace (type, parens) {
	while (character = peek())
		if (character < 33)
			next()
		else
			break

	if (parens > 0)
		// a comment between two runs leaves whitespace as the previous character
		return token(type) === 5 || tight(type, character) ? '' : ' '

	return token(type) > 2 || token(character) > 3 ? '' : ' '
}

/**
 * @param {string[]} children
 * @return {string[]}
 */
export function tokenizer (children) {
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
 * @param {number} count
 * @return {string}
 */
export function escaping (index, count) {
	while (--count && next())
		// not 0-9 A-F a-f
		if (character < 48 || character > 102 || (character > 57 && character < 65) || (character > 70 && character < 97))
			break

	return slice(index, caret() + (count < 6 && peek() == 32 && next() == 32))
}

/**
 * @param {number} type
 * @return {number}
 */
export function delimiter (type) {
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
export function commenter (type, index) {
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
export function identifier (index) {
	while (!token(peek()))
		next()

	return slice(index, position)
}
