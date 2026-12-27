import js from '@eslint/js'
import jsdoc from 'eslint-plugin-jsdoc'

export default [
	{
		ignores: ['script/', 'test/', 'dist/', 'docs/', 'coverage/']
	},
	js.configs.recommended,
	{
		plugins: {jsdoc},
		languageOptions: {
			// The published sources stay within ES2016 syntax.
			ecmaVersion: 2016,
			sourceType: 'module',
			globals: {TextEncoder: 'readonly'}
		},
		rules: {
			'indent': ['error', 'tab', {SwitchCase: 1}],
			'linebreak-style': ['error', 'unix'],
			'quotes': ['error', 'single'],
			'semi': ['error', 'never'],
			'no-cond-assign': ['off'],
			'no-redeclare': ['off'],
			'no-fallthrough': ['off'],
			'no-console': ['off'],
			'no-unsafe-finally': ['off'],
			'no-shadow-restricted-names': ['error'],
			'no-whitespace-before-property': ['error'],
			'no-else-return': ['error'],
			'eol-last': ['error'],
			'func-call-spacing': ['error', 'never'],
			'brace-style': ['error', '1tbs', {allowSingleLine: true}],
			'jsdoc/require-jsdoc': ['error', {require: {ArrowFunctionExpression: true, FunctionDeclaration: true}}],
			'no-trailing-spaces': ['error', {skipBlankLines: true}],
			'no-constant-condition': ['off'],
			// The parser initializes all of its state up front, even values that every path overwrites.
			'no-useless-assignment': ['off']
		}
	}
]
