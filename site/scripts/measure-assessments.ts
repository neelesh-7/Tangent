/**
 * Prints average practice-set length per recorded lesson, and the unit-test and
 * exam blueprints. Usage: npx tsx scripts/measure-assessments.ts
 */
import { courses } from '../src/content'
import { buildPracticeSet, estimateMinutes } from '../src/engine/api'
import { examBlueprint, unitTestBlueprint } from '../src/engine/assessments'

const RUNS = 40
for (const course of courses) {
  if (course.status !== 'ready') continue
  for (const unit of course.units) {
    for (const lesson of unit.lessons) {
      if (lesson.status !== 'ready') continue
      let total = 0
      let items = 0
      for (let i = 0; i < RUNS; i++) {
        const refs = buildPracticeSet(lesson)
        total += estimateMinutes(refs)
        items += refs.length
      }
      console.log(`practice ${lesson.id}: ${(items / RUNS).toFixed(1)} questions, ${(total / RUNS).toFixed(1)} min avg (skills: ${lesson.skills.length})`)
    }
    const ready = unit.lessons.some((l) => l.status === 'ready')
    if (ready) {
      const bp = unitTestBlueprint(unit)
      console.log(`unit test ${unit.id}: ${bp.questions} questions, ${bp.minutes} min, ${bp.marks} marks, partial=${bp.partial}`)
    }
  }
  const ex = examBlueprint(course)
  console.log(`exam ${course.id}: ${ex.questions} questions, ${ex.minutes} min, ${ex.marks} marks, parts=${ex.parts.map((p) => `${p.id}:${p.marks}`).join(' ')}`)
}
