import { useState } from 'react'
import { ArrowRight, Check, ChevronRight, Flag, Play, RotateCcw, Trophy } from 'lucide-react'
import { Dialog } from './Dialog'
import { lessons, levels, perLevel, solved } from './lessons'
import { nextLesson, openLesson, type Course } from './course'

export default function CourseMap({ course, reset }: { course: Course, reset: () => void }) {
  const [confirmReset, setConfirmReset] = useState(false)
  const next = nextLesson(course)
  const [level, setLevel] = useState(() => {
    const current = lessons.findIndex(l => l.id === course.last)
    return Math.max(0, Math.floor(current / perLevel))
  })
  const block = (i: number) => lessons.slice(i * perLevel, (i + 1) * perLevel)
  const allDone = course.done.length === lessons.length
  return (
    <main className="course wrap">
      <div className="course-heading">
        <h1>Карта курса</h1>
        {next && <button className="primary" onClick={() => openLesson(next)}>
          {course.last ? 'Продолжить' : 'Начать курс'}<ArrowRight />
        </button>}
      </div>
      <div className="course-layout">
        <div>
          <div className="course-progress">
            {allDone ? <Trophy /> : <Flag />}
            <span>{allDone ? 'Курс пройден!' : 'Пройдено заданий'}</span>
            <strong>{course.done.length} из {lessons.length}</strong>
          </div>
          <progress aria-label="Прогресс курса" value={course.done.length} max={lessons.length} />
          <nav aria-label="Уровни курса" className="levels">
            {levels.map((name, i) => <button key={name} aria-pressed={i === level} onClick={() => setLevel(i)}>
              <span className="level-number">0{i + 1}</span>{name}
              <small>{block(i).filter(l => course.done.includes(l.id)).length}/{perLevel}</small>
            </button>)}
          </nav>
          {course.last && <button className="reset-course" onClick={() => setConfirmReset(true)}>
            <RotateCcw />Сбросить прогресс
          </button>}
        </div>
        <section className="lesson-list panel" aria-label={levels[level]}>
          {block(level).map((lesson, i) => {
            const done = course.done.includes(lesson.id)
            const attempt = course.attempts[lesson.id]
            const ongoing = attempt && !solved(lesson, attempt.session.repo)
            const number = level * perLevel + i + 1
            return <button key={lesson.id} className={`lesson ${done ? 'passed' : next === lesson ? 'current' : ''}`}
              onClick={() => openLesson(lesson)}>
              <span className="lesson-point">{done ? <Check /> : next === lesson ? <Play /> : number}</span>
              <span className="lesson-label">
                <strong>{lesson.title}</strong>
                <span><code>{lesson.focus}</code> · {lesson.minutes} мин</span>
              </span>
              {ongoing ? <small>В процессе</small> : done && <small>Пройдено</small>}
              <ChevronRight />
            </button>
          })}
          <div className="level-footer">
            <span>Уровень {level + 1} из {levels.length}</span>
            {level < levels.length - 1
              ? <button onClick={() => setLevel(level + 1)}>Следующий уровень <ArrowRight /></button>
              : <button onClick={() => setLevel(0)}>К началу курса <ArrowRight /></button>}
          </div>
        </section>
      </div>
      {confirmReset && <Dialog title="Сбросить весь прогресс?" close={() => setConfirmReset(false)}>
        <p>Все задания снова станут непройденными. История команд, подсказки и сохранённые попытки этой версии удалятся из браузера.</p>
        <div className="confirm">
          <button className="secondary" onClick={() => setConfirmReset(false)}>Отмена</button>
          <button className="primary" onClick={() => { reset(); setLevel(0); setConfirmReset(false) }}>Сбросить всё</button>
        </div>
      </Dialog>}
    </main>
  )
}
