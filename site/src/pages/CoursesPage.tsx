import type { ReactNode } from 'react'
import { CourseCard } from '../components/course/CourseCard'
import { Container } from '../components/layout/Container'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { Badge } from '../components/ui/Badge'
import { BookIcon, GraduationIcon } from '../components/ui/Icon'
import { REGION_LINE } from '../config'
import { courses } from '../content'
import type { Course } from '../content/types'
import { useProgress } from '../lib/progress/store'

const byStatus = (a: Course, b: Course) => (a.status === b.status ? 0 : a.status === 'ready' ? -1 : 1)

export default function CoursesPage() {
  useDocumentTitle('Courses')
  const progress = useProgress()
  const highSchool = courses.filter((c) => c.category === 'high-school').sort(byStatus)
  const university = courses.filter((c) => c.category === 'university').sort(byStatus)

  return (
    <Container size="wide" className="pb-4 pt-8 sm:pt-12">
      <header className="max-w-2xl animate-rise">
        <h1 className="text-4xl font-extrabold leading-[1.05] text-ink sm:text-5xl">Courses</h1>
        <p className="mt-3 text-lg leading-relaxed text-muted">
          Free lessons, practice, unit tests and a practice exam. Start any course without an account — your progress saves as you go.
        </p>
      </header>

      <CourseGroup
        id="high-school"
        icon={<BookIcon size={20} />}
        title="High school (Ontario)"
        blurb={REGION_LINE}
        courses={highSchool}
        progress={progress}
      />
      <CourseGroup
        id="university"
        icon={<GraduationIcon size={20} />}
        title="University"
        blurb="First- and second-year engineering, coming soon."
        courses={university}
        progress={progress}
        badge={
          <Badge tone="accent" size="sm">
            Coming soon
          </Badge>
        }
      />
    </Container>
  )
}

function CourseGroup({
  id,
  icon,
  title,
  blurb,
  courses: list,
  progress,
  badge,
}: {
  id: string
  icon: ReactNode
  title: string
  blurb: string
  courses: Course[]
  progress: ReturnType<typeof useProgress>
  badge?: ReactNode
}) {
  if (list.length === 0) return null
  return (
    <section aria-labelledby={`${id}-heading`} className="mt-12">
      <div className="flex flex-wrap items-center gap-3 border-b border-line pb-3">
        <span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-brand-ink">{icon}</span>
        <h2 id={`${id}-heading`} className="text-2xl font-extrabold text-ink">
          {title}
        </h2>
        {badge}
        <p className="w-full text-sm text-muted sm:ml-auto sm:w-auto">{blurb}</p>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((course) => (
          <CourseCard
            key={course.id}
            course={course}
            progress={progress}
            variant={course.status === 'ready' ? 'feature' : 'compact'}
            className={course.status === 'ready' ? 'sm:col-span-2 lg:col-span-3' : undefined}
          />
        ))}
      </div>
    </section>
  )
}
