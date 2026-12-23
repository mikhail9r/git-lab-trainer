import type { Session } from './git'
import { lessons, solved, type Lesson } from './lessons'

export interface Entry {
  command: string
  output: string
  kind: 'ok' | 'error' | 'undo' | 'cancel'
}

export interface Attempt {
  session: Session
  entries: Entry[]
  clearedAt: number | null
  hint: number
}

export interface Course {
  done: string[]
  last?: string
  attempts: Record<string, Attempt>
}

export const storageKey = 'git-lab:public:course:v2'

export function loadCourse(): Course {
  const empty: Course = { done: [], attempts: {} }
  try {
    localStorage.removeItem('git-lab:public:course:v1')
    const data: Course = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (!Array.isArray(data?.done) || !data.attempts) return empty
    const result: Course = { ...empty, last: data.last }
    for (const lesson of lessons) {
      if (data.done.includes(lesson.id)) result.done.push(lesson.id)
      const attempt = data.attempts[lesson.id]
      const repo = attempt?.session?.repo
      if (repo && repo.commits?.[repo.branches?.[repo.active]] && Array.isArray(repo.staged) &&
        Array.isArray(attempt.entries) && Array.isArray(attempt.session.snapshots)) {
        result.attempts[lesson.id] = attempt
      }
    }
    return result
  } catch {
    return empty
  }
}

export function record(course: Course, lesson: Lesson, attempt: Attempt): Course {
  const passed = solved(lesson, attempt.session.repo)
  return {
    done: passed && !course.done.includes(lesson.id) ? [...course.done, lesson.id] : course.done,
    last: lesson.id,
    attempts: { ...course.attempts, [lesson.id]: attempt },
  }
}

export function nextLesson(course: Course, current?: Lesson) {
  const last = current ?? lessons.find(l => l.id === course.last)
  if (last && !current && !solved(last, course.attempts[last.id]?.session.repo ?? last.start)) return last
  const i = last ? lessons.indexOf(last) + 1 : 0
  return [...lessons.slice(i), ...lessons.slice(0, i)].find(l => l !== current && !course.done.includes(l.id))
}

export function openLesson(lesson: Lesson) {
  location.hash = 'lesson/' + lesson.id
}
