/**
 * Plans every published unit test and course exam with the real engine and writes their numbers
 * (questions, minutes, marks) to src/content/assessmentFacts.generated.ts, which the home page, the
 * unit page and every lesson page read instead of planning while they render
 * (src/content/assessmentFacts.ts).
 *
 * Usage (from site/):
 *   npx tsx scripts/assessment-facts.ts           writes the file
 *   npx tsx scripts/assessment-facts.ts --check   only checks it (exit code 1 when it is stale)
 * Run it after changing a lesson's practice (its skills), a skill's generator or the assessments
 * engine (a lesson published from the admin dashboard has no practice and needs no run);
 * src/content/assessmentFacts.test.ts fails until the file matches.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { courses } from '../src/content'
import { assessmentFactsModule, factSummary, planAssessmentFacts, REGENERATE_FACTS } from '../src/content/assessmentFactsPlan'

const file = fileURLToPath(new URL('../src/content/assessmentFacts.generated.ts', import.meta.url))
const facts = planAssessmentFacts(courses)
const text = assessmentFactsModule(facts, courses)

let current = ''
try {
  current = readFileSync(file, 'utf8')
} catch {
  // no file yet: it is written below
}

for (const course of courses) {
  for (const unit of course.units) {
    const fact = facts.unitTests[unit.id]
    if (fact) console.log(`Unit ${unit.number} test: ${factSummary(fact)}`)
  }
  const exam = facts.exams[course.id]
  if (exam) console.log(`${course.title} exam: ${factSummary(exam)}`)
}

if (process.argv.includes('--check')) {
  if (current !== text) {
    console.error(`${file} is stale. Regenerate it (from the repo root) with: ${REGENERATE_FACTS}`)
    process.exit(1)
  }
  console.log('assessmentFacts.generated.ts is up to date.')
} else if (current === text) {
  console.log('assessmentFacts.generated.ts is already up to date.')
} else {
  writeFileSync(file, text)
  console.log(`Wrote ${file}`)
}
