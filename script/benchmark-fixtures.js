const hash = index => ((index + 1) * 2654435761 >>> 0).toString(36)
const stylesheet = Array.from({length: 200}, (_, index) => `
	/* Card ${index} */
	.css-${hash(index)}-Card {
		display: flex;
		align-items: center;
		padding: ${index % 12 + 4}px ${index % 16 + 8}px;
		color: rgb(${index % 256}, 32, 64);
		background: linear-gradient(90deg, #fff, #eee);
		border-radius: 4px;
		user-select: none;
		transform: translate3d(0, 0, 0);
		&:hover { opacity: 0.85; }
		& > .css-${hash(index + 200)}-Label { flex: 1; overflow: hidden; text-overflow: ellipsis; }
		@media (min-width: 768px) { width: calc(100% - 32px); }
	}
`).join('\n')

export const fixtures = [
	{
		name: 'hashed component',
		css: `.css-1a2b3c-Button {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			padding: 8px 16px;
			border-radius: 4px;
			background: var(--accent, #635bff);
			color: #123abc;
			font: inherit;
			font-size: 14px;
			line-height: 1.5;
			cursor: pointer;
			user-select: none;
			transition: opacity 150ms ease;
			&:hover { opacity: 0.85; }
			& > .css-4d5e6f-Icon { width: 20px; margin-right: 8px; }
			@media (min-width: 768px) { padding: 12px 24px; }
		}`
	},
	{
		name: 'nested selectors',
		css: `.card, .panel {
			display: flex;
			flex-direction: column;
			&:hover, &:focus-within { transform: translateY(-2px); }
			& > .header {
				display: flex;
				align-items: center;
				.title, .subtitle {
					margin: 0;
					& a { color: inherit; &:hover { text-decoration: underline; } }
				}
			}
			&[data-active="true"] { border-color: var(--accent); }
			&::before { content: "Open {details}"; }
		}`
	},
	{
		name: 'responsive',
		css: `.layout {
			--gap: 16px;
			display: grid;
			gap: var(--gap);
			grid-template-columns: 1fr;
			@media (min-width: 640px) {
				grid-template-columns: repeat(2, minmax(0, 1fr));
				.sidebar { display: block; }
			}
			@media (min-width: 1024px) {
				grid-template-columns: 240px minmax(0, 1fr);
				main { padding: calc(var(--gap) * 2); }
			}
			@supports (display: grid) { & > * { min-width: 0; } }
			@media (prefers-reduced-motion: reduce) { & * { transition: none; } }
		}`
	},
	{
		name: 'animations and forms',
		css: `@keyframes enter {
			from { opacity: 0; transform: translateY(8px); }
			to { opacity: 1; transform: translateY(0); }
		}
		.dialog {
			display: flex;
			animation: enter 200ms ease-out;
			transform-origin: center;
			backdrop-filter: blur(8px);
			input {
				appearance: none;
				user-select: text;
				&::placeholder { color: #777; }
				&:read-only { cursor: default; }
				&:focus { outline: 2px solid var(--accent); }
			}
		}`
	},
	{name: 'stylesheet', css: stylesheet},
	// Real styles are mostly lowercase, so this keeps the parser's paths for other letters measured.
	{name: 'uppercase stylesheet', css: stylesheet.toUpperCase()}
]
