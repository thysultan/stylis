import {IMPORT, LAYER, CHARSET, COMMENT, RULESET, DECLARATION, KEYFRAMES, NAMESPACE} from './Enum.js'
import {strlen} from './Utility.js'

/**
 * @param {object[]} children
 * @param {function} callback
 * @return {string}
 */
export const serialize = (children, callback) => {
	var output = ''

	for (var i = 0; i < children.length; i++)
		output += callback(children[i], i, children, callback) || ''

	return output
}

/**
 * @param {object} element
 * @param {number} index
 * @param {object[]} children
 * @param {function} callback
 * @return {string}
 */
export const stringify = (element, index, children, callback) => {
	switch (element.type) {
		case IMPORT: case CHARSET: case NAMESPACE: case DECLARATION: return element.return = element.return || element.value
		case COMMENT: return ''
		case KEYFRAMES: return element.return = element.value + '{' + serialize(element.children, callback) + '}'
		case RULESET: if (!strlen(element.value = element.props.join(','))) return ''
	}

	// empty layers set the layer order, and only named ones have a statement form
	return strlen(children = serialize(element.children, callback)) ? element.return = element.value + '{' + children + '}' : element.type === LAYER ? element.return = element.return || element.value + (strlen(element.value) > 7 ? ';' : '{}') : ''
}
