import {execFileSync} from 'node:child_process'
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {Bench} from 'tinybench'
import {fixtures} from './benchmark-fixtures.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const usage = 'Usage: pnpm bench [--ref <git ref>] [--base <git ref>] [--include-remote-sheets] [--runs <count>] [--duration <ms>] [--json]'
let options

try {
	options = parseArgs({options: {
		ref: {type: 'string'},
		base: {type: 'string'},
		'include-remote-sheets': {type: 'boolean'},
		runs: {type: 'string', default: '10'},
		duration: {type: 'string', default: '250'},
		json: {type: 'boolean'},
		// Internal: measures the build at this path and prints the timings as JSON.
		worker: {type: 'string'}
	}}).values
} catch (error) {
	console.error(error.message + '\n' + usage)
	process.exit(1)
}

const {ref, base, json, worker} = options
const runs = Number(options.runs)
const duration = Number(options.duration)

if (!Number.isSafeInteger(runs) || runs < (base ? 2 : 1) || !(duration > 0)) {
	console.error('--runs must be a positive integer, and at least 2 with --base, and --duration a positive number of milliseconds.\n' + usage)
	process.exit(1)
}

// Published stylesheets, pinned so that every run reads the same bytes.
const sheets = [
	'bootstrap@5.3.3/dist/css/bootstrap.css',
	'bootstrap@5.3.3/dist/css/bootstrap.min.css',
	'bulma@1.0.2/css/bulma.css',
	'@primer/css@21.3.1/dist/primer.css',
	'normalize.css@8.0.1/normalize.css'
]

// Downloads are cached in the temporary directory so that repeated runs do not depend on the network.
const download = async path => {
	const file = join(tmpdir(), 'stylis-benchmark-sheets', path.replace(/[@/]/g, '_'))

	if (existsSync(file))
		return readFileSync(file, 'utf8')

	const response = await fetch('https://cdn.jsdelivr.net/npm/' + path)

	if (!response.ok)
		throw new Error(`Could not download ${path}: ${response.status}`)

	const css = await response.text()

	mkdirSync(join(file, '..'), {recursive: true})
	writeFileSync(file, css)

	return css
}

const inputs = options['include-remote-sheets'] ? fixtures.concat(await Promise.all(sheets.map(async path => ({name: path.split('/').pop(), css: await download(path)})))) : fixtures
const pipelines = ['compile', 'stringify', 'prefix + stringify']

// CSS-in-JS libraries hand Stylis strings concatenated from template parts, which V8 keeps
// as ropes until they are first read, so every operation rebuilds its input from parts the same way.
const concat = parts => {
	let css = ''

	for (let index = 0; index < parts.length; index++)
		css += parts[index]

	return css
}

const measureBuild = async path => {
	const {compile, serialize, stringify, middleware, prefixer} = await import(pathToFileURL(path))
	const prefixed = middleware([prefixer, stringify])
	// Serialization and prefixing mutate the tree, so each operation compiles fresh input.
	const operations = {
		'compile': css => compile(css),
		'stringify': css => serialize(compile(css), stringify),
		'prefix + stringify': css => serialize(compile(css), prefixed)
	}

	const bench = new Bench({time: duration, timestampProvider: 'hrtimeNow', subtractTimerOverhead: true, throws: true})

	for (const input of inputs) {
		const parts = input.css.split(/(?<=;)/)

		for (const pipeline of pipelines)
			bench.add(input.name + ' ' + pipeline, () => operations[pipeline](concat(parts)))
	}

	// The mean keeps the cost of garbage collection, which lands on a few operations and which a median would leave out.
	return bench.runSync().map(task => ({microseconds: task.result.latency.mean * 1000, error: task.result.latency.rme}))
}

if (worker) {
	console.log(JSON.stringify(await measureBuild(worker)))
	process.exit()
}

// Other refs are benchmarked from their own sources, while the fixtures and this script stay those of the checkout.
const directories = []
const extract = ref => {
	const directory = mkdtempSync(join(tmpdir(), 'stylis-benchmark-'))

	directories.push(directory)
	execFileSync('tar', ['-x', '-C', directory], {input: execFileSync('git', ['archive', ref, 'index.js', 'src'], {cwd: root})})
	writeFileSync(join(directory, 'package.json'), '{"type": "module"}\n')

	return join(directory, 'index.js')
}
const describe = ref => ref ? `${ref} (${execFileSync('git', ['rev-parse', '--short', ref], {cwd: root, encoding: 'utf8'}).trim()})` : 'checkout'
const builds = (base ? [base, ref] : [ref]).map(ref => ({ref: ref || null, label: describe(ref), runs: []}))

// Each build runs in fresh processes, because code compiled in one process can be a few percent
// faster or slower than the same code compiled in another. Alternating the order cancels out drift.
try {
	const paths = builds.map(build => build.ref ? extract(build.ref) : join(root, 'index.js'))

	for (let run = 0; run < runs; run++)
		for (let turn = 0; turn < builds.length; turn++) {
			const build = (run + turn) % builds.length
			const argv = process.argv.slice(2).concat('--worker', paths[build])

			if (!json)
				process.stderr.write(`\rRun ${run + 1} of ${runs}`)

			builds[build].runs.push(JSON.parse(execFileSync(process.execPath, [fileURLToPath(import.meta.url), ...argv], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']})))
		}
} finally {
	for (const directory of directories)
		rmSync(directory, {recursive: true, force: true})
}

if (!json)
	process.stderr.write('\r\x1b[K')

// Two-sided 95% quantiles of Student's t distribution for 1 to 30 degrees of freedom, and of the normal distribution beyond.
const quantiles = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145, 2.131, 2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048, 2.045, 2.042]

// Times are compared on a log scale, so the means are geometric and the intervals are ratios.
const estimate = logs => {
	const mean = logs.reduce((sum, log) => sum + log, 0) / logs.length
	const deviation = logs.length > 1 ? Math.sqrt(logs.reduce((sum, log) => sum + (log - mean) ** 2, 0) / (logs.length - 1)) : 0
	const margin = (quantiles[logs.length - 2] || 1.96) * deviation / Math.sqrt(logs.length)

	return {value: Math.exp(mean), low: Math.exp(mean - margin), high: Math.exp(mean + margin)}
}

const cases = inputs.flatMap(input => pipelines.map(pipeline => ({workload: input.name, pipeline})))
// Runs are paired, so each speedup comes from the log ratio of the base and target times of the same run.
const logRatios = base ? cases.map((_, index) => builds[0].runs.map((run, number) => Math.log(run[index].microseconds / builds[1].runs[number][index].microseconds))) : []
const results = cases.map((result, index) => ({
	...result,
	microseconds: builds.map(build => estimate(build.runs.map(run => Math.log(run[index].microseconds)))),
	speedup: base && estimate(logRatios[index])
}))
// Averaging every case within each run gives one overall speedup, which shows small changes that are spread across all cases.
const overall = base && estimate(builds[0].runs.map((_, number) => logRatios.reduce((sum, ratios) => sum + ratios[number], 0) / cases.length))
const measurements = builds.flatMap(build => build.runs.flat())
const noisy = measurements.filter(measurement => measurement.error > 3).length

if (json) {
	console.log(JSON.stringify({builds: builds.map(build => build.label), node: process.version, platform: process.platform, arch: process.arch, runs, durationMs: duration, results, overall}, null, 2))
} else {
	const time = microseconds => microseconds < 1000 ? microseconds.toFixed(2) + ' µs' : (microseconds / 1000).toFixed(2) + ' ms'
	// A speedup is called faster or slower only when its 95% confidence interval leaves out no change.
	const change = ({value, low, high}) => low > 1 ? `${value.toFixed(2)}× faster (${low.toFixed(2)}–${high.toFixed(2)})` : high < 1 ? `${(1 / value).toFixed(2)}× slower (${(1 / high).toFixed(2)}–${(1 / low).toFixed(2)})` : `${value.toFixed(2)}× (${low.toFixed(2)}–${high.toFixed(2)})`
	const spread = ({value, high}) => '±' + ((high / value - 1) * 100).toFixed(1) + '%'
	const rows = [['', ...builds.map(build => build.ref || 'checkout'), base ? 'change' : 'spread']]
	let workload

	for (const result of results) {
		if (result.workload !== workload)
			rows.push([workload = result.workload, ...builds.map(() => ''), ''])

		rows.push(['  ' + result.pipeline, ...result.microseconds.map(estimate => time(estimate.value)), base ? change(result.speedup) : spread(result.microseconds[0])])
	}

	if (base)
		rows.push(['', '', '', ''], ['all cases', '', '', change(overall)])

	const widths = rows[0].map((_, column) => Math.max(...rows.map(row => row[column].length)))

	console.log(`Stylis ${builds.map(build => build.label).reverse().join(' against ')} | Node ${process.version} | ${process.platform}/${process.arch} | ${runs} runs of at least ${duration} ms per case\n`)

	for (const row of rows)
		console.log(row.map((cell, column) => column && column <= builds.length ? cell.padStart(widths[column]) : cell.padEnd(widths[column])).join('   ').trimEnd())

	if (noisy)
		console.log(`\n${noisy} of ${measurements.length} measurements varied by more than ±3% within their run, so the machine was probably busy.`)
}
