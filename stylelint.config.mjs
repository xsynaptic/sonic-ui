const anyValue = ['/^.+$/'];

// Supported at the floor (Chrome 111, Safari 16.4, Firefox 128) but flagged, since Baseline 2022 sits just under it
const atFloor = {
	ignoreAtRules: ['property', 'container'],
	ignoreFunctions: ['color-mix', 'oklab', 'oklch', 'sin', 'cos', 'tan', 'atan2'],
	ignoreProperties: {
		'container-type': anyValue,
		'forced-color-adjust': anyValue,
		outline: anyValue,
		'user-select': anyValue,
	},
	ignoreSelectors: ['has', 'selection'],
	ignoreUnits: ['cqi', 'cqb'],
};

// Used on purpose above the floor; each note says what an older browser loses
const aboveFloor = {
	// A readout appears without its fade
	ignoreAtRules: ['starting-style'],
	ignoreFunctions: ['round'],
	ignoreProperties: {
		// Prefixed at build
		'/^mask(-composite|-image|-repeat)?$/': anyValue,
		// A readout stays shut without anchor positioning, and typed entry with it
		'/^position-(area|try-fallbacks)$/': anyValue,
		// Nothing is lost; the number box only undoes the value sheet's guarded `content`
		'field-sizing': ['fixed'],
		// A button's stacked legend centers on its line box rather than its ink, a little off its characters
		'text-box': anyValue,
		// Set on each canvas by script; without it, changing only the tint hue, the tint dynamics or the palette's stop count shows at the next repaint
		'transition-behavior': ['allow-discrete'],
	},
	ignoreSelectors: [
		// Flattened at build
		'nesting',
		// A readout stays shut
		'popover-open',
	],
};

/** @type {import('stylelint').Config} */
export default {
	extends: ['@xsynaptic/stylelint-config'],
	ignoreFiles: ['playground/src/pages/lab/**'],
	overrides: [
		{
			files: ['packages/sonic-ui/src/**/*.css'],
			plugins: ['stylelint-plugin-use-baseline'],
			rules: {
				'plugin/use-baseline': [
					true,
					{
						available: 2022,
						ignoreAtRules: [...atFloor.ignoreAtRules, ...aboveFloor.ignoreAtRules],
						ignoreFunctions: [...atFloor.ignoreFunctions, ...aboveFloor.ignoreFunctions],
						ignoreProperties: { ...atFloor.ignoreProperties, ...aboveFloor.ignoreProperties },
						ignoreSelectors: [...atFloor.ignoreSelectors, ...aboveFloor.ignoreSelectors],
						ignoreUnits: atFloor.ignoreUnits,
					},
				],
			},
		},
		{
			// Public tokens stay unset so a consumer can set them at any scope; the controls resolve them into private values
			files: ['packages/sonic-ui/src/styles/**/*.css'],
			rules: {
				'a11y/no-outline-none': null,
				'custom-property-pattern': '^_?sonic-[a-z0-9]+(-[a-z0-9]+)*$',
				'property-disallowed-list': ['/^--sonic-/'],
				'selector-disallowed-list': [
					'/:root/',
					// Only the pre-upgrade placeholder may name a tag, so a renamed element keeps every look
					String.raw`/(^|[\s>+~(])sonic-(button|dial|meter|segmented|slider)(?![\w-]|,|[^\s,]*:not\(:defined)/`,
				],
			},
		},
		{
			// A theme sets public tokens and nothing else
			files: ['packages/sonic-ui/src/themes/**/*.css'],
			rules: {
				'custom-property-pattern': '^sonic-[a-z0-9]+(-[a-z0-9]+)*$',
				'property-disallowed-list': ['/^--_/'],
			},
		},
	],
	reportDescriptionlessDisables: true,
	reportInvalidScopeDisables: true,
	reportNeedlessDisables: true,
	reportUnscopedDisables: true,
	rules: {
		// A fallow suppression sits directly under the comment explaining its rule, as stylelint's own commands may
		'comment-empty-line-before': [
			'always',
			{
				except: ['first-nested'],
				ignore: ['stylelint-commands'],
				ignoreComments: ['/^fallow-ignore/'],
			},
		],
	},
};
