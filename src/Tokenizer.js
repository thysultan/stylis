import {DECLARATION} from './Enum.js'
import {from, trim, strlen, substr, append, assign} from './Utility.js'

export var line = 1
export var column = 1
export var length = 0
export var position = 0
export var character = 0
export var characters = ''

// Letters, digits and # % * - . _ mean nothing to the parser on their own.
var plain = new Uint8Array(128).map(function (value, index) { return /[\w#%*.-]/.test(from(index)) })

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
	character = position > 0 ? characters.charCodeAt(--position) | 0 : 0

	if (column--, character === 10)
		column = 1, line--

	return character
}

/**
 * @return {number}
 */
export function next () {
	character = position < length ? characters.charCodeAt(position++) | 0 : 0

	if (column++, character === 10)
		column = 1, line++

	return character
}

/**
 * @return {number}
 */
export function peek () {
	return look(position)
}

/**
 * @param {number} index
 * @return {number}
 */
function look (index) {
	// Every scan reads through this one call, so a single read past the end would move all of them
	// onto the slower path V8 keeps for out-of-bounds access. The bound is the string's own length
	// because charCodeAt loads that for its own check anyway, while the cached length is a variable
	// that V8 has to load again and check to be a number on every read.
	return index < characters.length ? characters.charCodeAt(index) | 0 : 0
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
	return substr(characters, begin, end)
}

/**
 * @param {number} type
 * @return {number}
 */
export function word (type) {
	return type < 128 ? plain[type] : 0
}

/**
 * @param {number} index
 * @return {string}
 */
export function words (index) {
	var end = position

	while (word(look(end)))
		end++

	// A run never holds a line break, so the cursor moves once for all of it.
	column += end - position, character = characters.charCodeAt((position = end) - 1)

	return slice(index, end)
}

/**
 * Reads a whole declaration when its text is already what the parser would produce, give or
 * take spaces the parser drops, so the property and value can be sliced from the source instead
 * of being rebuilt piece by piece. That is a run of plain characters, a colon, then plain words,
 * quoted strings without escapes or line breaks, and parentheses, separated by single spaces or
 * by ! + and , and closed by a semicolon or by the brace that ends the block. Spaces after the
 * colon, around ! + , and before the closing character are left out, as the parser would leave
 * them out. Any other shape returns null without moving, which leaves the declaration to the
 * parser.
 * @param {object} root
 * @param {object?} parent
 * @param {object[]} siblings
 * @return {object?}
 */
export function declare (root, parent, siblings) {
	var begin = position - 1
	var index = position
	var depth = 0
	var children = ''

	// A class or id selector with a pseudo-class would otherwise be scanned up to its brace.
	if (character === 46 || character === 35)
		return null

	while (word(look(index)))
		index++

	if (look(index) !== 58)
		return null

	for (var colon = index, start = ++index; ; index++)
		if (!word(character = look(index)))
			switch (character) {
				// \s
				case 32:
					if (depth) break
					if (index > start)
						if (token(character = look(index + 1)) === 4) children += slice(start, index)
						else if (word(character) || token(character) === 2) break
						else return null
					start = index + 1
					break
				// " '
				case 34: case 39:
					for (var type = character; (character = look(++index)) !== type;)
						if (!character || character === 10 || character === 92) return null
					break
				// (
				case 40: depth++
					break
				// )
				case 41: if (depth--) break
					return null
				// ! + ,
				case 33: case 43: case 44:
					if (!depth && look(index + 1) === 32) children += slice(start, ++index), start = index + 1
					break
				// ; }
				case 59: case 125:
					if (depth || !strlen(children += slice(start, index))) return null
					column += ++index - position, position = index
					return append(node(character > 59 || strlen(children) + colon + 2 < index ? slice(begin, colon + 1) + children + ';' : slice(begin, index), root, parent, DECLARATION, slice(begin, colon), children, colon - begin, siblings), siblings)
				default:
					return null
			}
}

/**
 * @param {number} type
 * @return {number}
 */
export function token (type) {
	switch (type) {
		// \0 \t \n \r \s whitespace token
		case 0: case 9: case 10: case 13: case 32:
			return 5
		// ! + , / > @ ~ isolate token
		case 33: case 43: case 44: case 47: case 62: case 64: case 126:
		// ; { } breakpoint token
		case 59: case 123: case 125:
			return 4
		// : accompanied token
		case 58:
			return 3
		// " ' ( [ opening delimit token
		case 34: case 39: case 40: case 91:
			return 2
		// ) ] closing delimit token
		case 41: case 93:
			return 1
	}

	return 0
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
 * @return {string}
 */
export function whitespace (type) {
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
