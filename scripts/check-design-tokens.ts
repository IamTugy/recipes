// Refuses raw design values in the web app's class strings, so screens use the tokens in docs/DESIGN.md.
// Usage: node scripts/check-design-tokens.ts [--warn] -- <files...>
// Exit 1 when a file has a violation (unless --warn, which only lists them). Non-app files are skipped.
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'

type Rule = { name: string; pattern: RegExp; fix: string }

const RULES: Rule[] = [
  {
    name: 'raw colour',
    pattern: /(?<![\w-])[a-z-]+-\[(?:#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\(|oklch\()[^\]]*\]/g,
    fix: 'use a colour token (bg-card, text-cream/60, border-tint/10)',
  },
  {
    name: 'raw size',
    pattern: /(?<![\w-])-?(?:text|w|h|size|min-w|min-h|max-w|max-h|p[xysetblr]?|m[xysetblr]?|gap(?:-[xy])?|top|bottom|start|end|inset(?:-[xy])?|rounded(?:-[a-z]+)?|leading|tracking)-\[(?!env\(|calc\(var|var\()[^\]]*\d(?:px|rem|em|%|vh|vw|dvh)[^\]]*\]/g,
    fix: 'use the spacing or type scale (text-sm, h-14, gap-4)',
  },
  {
    name: 'physical direction',
    pattern:
      /(?<![\w-])-?(?:(?:ml|mr|pl|pr|left|right|scroll-m[lr]|scroll-p[lr])-(?:\d[\w./]*|px|auto|full|\[[^\]]+\])|(?:rounded-[lr]|rounded-[tb][lr]|border-[lr])(?:-[\w./]+)?(?![\w-]))|(?<![\w-])text-(?:left|right)(?![\w-])/g,
    fix: 'use logical properties (ms-, me-, ps-, pe-, start-, end-, text-start)',
  },
]

const APP_SOURCE = /^apps\/app\/src\/.*\.(tsx|ts)$/
// shadcn components as generated: restyled through the token variables, never edited (docs/DESIGN.md §7).
const VENDORED = /^apps\/app\/src\/components\/ui\/[a-z-]+\.tsx$/
// Class strings sit in className, cn(), cva() and appearance objects; scanning string literals covers all of them.
const STRING_LITERAL = /(["'`])((?:\\.|(?!\1)[^\\])*)\1/g

export function findViolations({ source }: { source: string }) {
  const lines = source.split('\n')
  return lines.flatMap((line, index) =>
    [...line.matchAll(STRING_LITERAL)].flatMap(([, , text]) =>
      RULES.flatMap(rule =>
        [...text.matchAll(rule.pattern)].map(([match]) => ({ line: index + 1, match, rule })),
      ),
    ),
  )
}

function main() {
  const { values, positionals } = parseArgs({
    options: { warn: { type: 'boolean', default: false } },
    allowPositionals: true,
  })
  const files = positionals.filter(file => APP_SOURCE.test(file) && !VENDORED.test(file) && !/\.test\.tsx?$/.test(file))
  const report = files.flatMap(file =>
    findViolations({ source: readFileSync(file, 'utf8') }).map(v => `${file}:${v.line}  ${v.match}  (${v.rule.name}: ${v.rule.fix})`),
  )
  if (report.length === 0) return
  console.log(report.join('\n'))
  if (!values.warn) process.exit(1)
}

if (import.meta.url === `file://${process.argv[1]}`) main()
