import { useCallback, useEffect, useRef, useState } from 'react'
import { BookOpen, Map, Volume2, VolumeX } from 'lucide-react'
import Home from './Home'
import Exercise from './Exercise'
import CourseMap from './CourseMap'
import { commands } from './terminal'
import { lessons } from './lessons'
import { loadCourse, nextLesson, openLesson, record, storageKey, type Attempt } from './course'
import { Dialog } from './Dialog'

export default function App() {
  const [route, setRoute] = useState(location.hash)
  const [course, setCourse] = useState(loadCourse)
  const [notSaved, setNotSaved] = useState(false)
  const lesson = lessons.find(l => route === '#lesson/' + l.id)
  const map = route === '#course'
  const next = nextLesson(course, lesson)
  const update = useCallback((attempt: Attempt) => {
    if (lesson) setCourse(current => record(current, lesson, attempt))
  }, [lesson])

  useEffect(() => {
    function navigate() {
      setRoute(location.hash)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  useEffect(() => {
    if (!course.last) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(course))
      setNotSaved(false)
    } catch {
      setNotSaved(true)
    }
  }, [course])
  const [guide, setGuide] = useState(false)
  const [sound, setSound] = useState(false)
  const audio = useRef<AudioContext | null>(null)

  function play(enabled = sound) {
    if (!enabled || !window.AudioContext) return
    const context = audio.current ??= new AudioContext()
    const time = context.currentTime
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'triangle'
    oscillator.frequency.setValueAtTime(494, time)
    oscillator.frequency.setValueAtTime(740, time + 0.06)
    gain.gain.setValueAtTime(0.08, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.21)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start(time)
    oscillator.stop(time + 0.22)
  }

  function resetCourse() {
    try {
      localStorage.removeItem(storageKey)
      setNotSaved(false)
    } catch {
      setNotSaved(true)
    }
    setCourse({ done: [], attempts: {} })
  }

  function goHome() {
    location.hash = ''
    window.scrollTo(0, 0)
  }

  return (
    <div className={`app ${map || lesson ? 'training' : 'landing'}`}>
      <div aria-hidden="true" className="sky" />
      <header className="wrap">
        <button className="brand" aria-label="Git Lab, на главную" onClick={goHome}>
          <img width="39" height="39" alt="" src="./mark.svg" />Git Lab
        </button>
        <div className="tools">
          <button className="guide-button map-button" aria-label="Карта курса" aria-current={map ? 'page' : undefined}
            onClick={() => { location.hash = 'course' }}>
            <Map /><span>Карта курса</span><small>{course.done.length}/{lessons.length}</small>
          </button>
          <button className="guide-button" aria-label="Справочник команд" onClick={() => setGuide(true)}>
            <BookOpen />Справочник<span> команд</span>
          </button>
          <button className="icon-button sound" aria-label={sound ? 'Выключить звук' : 'Включить звук'}
            title={sound ? 'Выключить звук' : 'Включить звук'}
            onClick={() => { play(!sound); setSound(!sound) }}>
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
        </div>
      </header>
      {notSaved && <p className="storage-warning" role="status">Браузер не сохранил прогресс. Он доступен до обновления страницы.</p>}
      {lesson
        ? <Exercise key={lesson.id} lesson={lesson} savedAttempt={course.attempts[lesson.id]}
            update={update} next={next} play={play} />
        : map ? <CourseMap course={course} reset={resetCourse} />
        : <Home play={play} label={!next ? 'Карта курса' : course.last ? 'Продолжить' : 'Начать задание'}
            start={() => { play(); if (next) openLesson(next); else location.hash = 'course' }} />}
      {guide && <Dialog title="Справочник команд" close={() => setGuide(false)}>
        <p className="shortcuts"><code>Tab</code> дополняет команду, ветку или ID. Повторный Tab перебирает варианты. <code>clear</code> или <code>Ctrl+L</code> очищает экран, сохраняя историю по ↑ и ↓.</p>
        <dl className="reference">
          {commands.map(([command, description]) => (
            <div key={command}><dt><code>{command}</code></dt><dd>{description}</dd></div>
          ))}
        </dl>
      </Dialog>}
    </div>
  )
}
