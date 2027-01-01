// Finds colours that are not in src/theme/colors.js, and text that is too small.
// Run from the app folder: node .claude/skills/kalipeh-design/scripts/check.mjs
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const SKIP = [
  'theme/colors.js', // the palette itself
  'components/WelcomeArt.jsx', // drawings: flag, coins
  'context/ThemeContext.js', // old light/dark switch, no screen uses it
]
const COLOUR = /#[0-9a-f]{3,8}\b|(?:rgb|hsl)a?\([^)]*\)|(?:color|Color|fill|stroke)(?::\s*|=\{?)['"](?!none|transparent)[a-z]+['"]/gi

const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(f =>
  f.isDirectory() ? files(join(dir, f.name)) : /\.jsx?$/.test(f.name) ? [join(dir, f.name).replaceAll('\\', '/')] : [])

const found = []
for (const file of files('src')) {
  if (SKIP.some(s => file.endsWith(s))) continue
  readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, i) => {
    const code = line.replace(/(^|\s)\/\/.*$/, '')
    // Card and wallet logos keep the colours of their own brand.
    if (!/\bbg: '#.*\bfg:/.test(code)) {
      for (const c of code.match(COLOUR) ?? []) if (!/^rgba\(0,0,0/.test(c)) found.push(`${file}:${i + 1}  colour ${c}: use a name from src/theme/colors.js`)
    }
    const size = code.match(/fontSize: (\d+)/)?.[1]
    if (size && size < 12) found.push(`${file}:${i + 1}  text size ${size}: use 12 or more`)
  })
}
console.log(found.length ? found.join('\n') : 'Design check passed.')
process.exitCode = found.length ? 1 : 0
