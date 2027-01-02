import {MS, MOZ, WEBKIT, RULESET, KEYFRAMES, DECLARATION} from './Enum.js'
import {match, charat, substr, strlen, sizeof, replace, combine, filter, assign} from './Utility.js'
import {copy, lift, token, tokenize} from './Tokenizer.js'
import {serialize} from './Serializer.js'
import {prefix} from './Prefixer.js'

/**
 * @param {function[]} collection
 * @return {function}
 */
export const middleware = (collection) => {
	var length = sizeof(collection)

	return function (element, index, children, callback) {
		var output = ''

		for (var i = 0; i < length; i++)
			output += collection[i](element, index, children, callback) || ''

		return output
	}
}

/**
 * @param {function} callback
 * @return {function}
 */
export const rulesheet = (callback) => {
	return function (element) {
		if (!element.root)
			if (element = element.return)
				callback(element)
	}
}

/**
 * @param {object} element
 * @param {number} index
 * @param {object[]} children
 * @param {function} callback
 */
export const prefixer = (element, index, children, callback) => {
	if (element.length > -1)
		if (!element.return)
			switch (element.type) {
				case DECLARATION: element.return = prefix(element.value, element.length, children)
					return
				case KEYFRAMES:
					return serialize([copy(element, {value: replace(element.value, '@', '@' + WEBKIT)})], callback)
				case RULESET:
					if (element.length)
						return combine(children = element.props, function (value) {
							switch (match(value, callback = /(::plac\w+|:read-\w+)/)) {
								// :read-(only|write)
								case ':read-only': case ':read-write':
									lift(copy(element, {props: [replace(value, /:(read-\w+)/, ':' + MOZ + '$1')]}))
									lift(copy(element, {props: [value]}))
									assign(element, {props: filter(children, callback)})
									break
								// :placeholder
								case '::placeholder':
									lift(copy(element, {props: [replace(value, /:(plac\w+)/, ':' + WEBKIT + 'input-$1')]}))
									lift(copy(element, {props: [replace(value, /:(plac\w+)/, ':' + MOZ + '$1')]}))
									lift(copy(element, {props: [replace(value, /:(plac\w+)/, MS + 'input-$1')]}))
									lift(copy(element, {props: [value]}))
									assign(element, {props: filter(children, callback)})
									break
							}

							return ''
						})
			}
}

/**
 * @param {string} value
 * @param {string[]} children
 */
const scope = (value, children) => {
	var index = sizeof(children)
	while (token(charat(children[--index], 0)) < 4);
	// in an element with :global() only its own class, id or attribute can take the root
	if (children[++index + 1] === 'global')
		while (children[index] && !match(children[index], /^[^(]*[.#[]/))
			++index
	children[index] = children[index] === ':' ? value + ':' : children[index] + value
}

/**
 * @param {object} element
 * @param {number} index
 * @param {object[]} children
 */
export const namespace = (element) => {
	switch (element.type) {
		case RULESET:
			element.props = element.props.map(function (value) {
				return combine(tokenize(value), function (value, index, children) {
					switch (charat(value, 0)) {
						// \f
						case 12:
							return substr(value, 1, strlen(value))
						// + > ~
						case 43: case 62: case 126:
							// keep the root in front and add it to the last element, before any pseudo-class
							if (index === 1 || index === 2 && children[1] === ' ') {
								value = element + value
								scope(element, children)
								// an empty first child marks that the root is already in place
								children[0] = ''
							}
						// \0 (
						case 0: case 40:
							return value
						// :
						case 58:
							if (children[++index] === 'global')
								children[index] = '', children[++index] = '\f' + substr(children[index], index = 1, -1)
						// \s
						case 32:
							return index === 1 ? '' : value
						default:
							if (children[0]) {
								if (!index)
									return element = value, children[1] ? '' : value
								if (index === 2)
									value += element
								if (!children[index + 1])
									value += element
							}
							return value
					}
				})
			})
	}
}
