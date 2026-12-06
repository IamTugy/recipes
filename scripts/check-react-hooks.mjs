// Fails on React Hooks rule violations only. The full lint has a backlog of older issues, but this class of bug
// throws at runtime in production and tsc alone doesn't catch it, so it gates every PR.
import { ESLint } from 'eslint'

const eslint = new ESLint()
const results = await eslint.lintFiles(['src/**/*.{ts,tsx}'])
const hookIssues = results.flatMap(result =>
  result.messages
    .filter(message => message.ruleId?.startsWith('react-hooks/'))
    .map(message => `${result.filePath}:${message.line} ${message.ruleId} ${message.message}`),
)

if (hookIssues.length > 0) {
  console.error(`React Hooks rule violations found:\n${hookIssues.join('\n')}`)
  process.exit(1)
}
console.log('No react-hooks violations found.')
