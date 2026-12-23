import { useEffect, useRef, useState } from 'react'
import { ArrowDownLeft, ArrowRight, Check, ChevronLeft, ChevronRight, CircleCheck,
  CornerDownLeft, Flag, GitBranch, GitFork, Lightbulb, RotateCcw, Terminal, Undo2, X } from 'lucide-react'
import { Dialog } from './Dialog'
import { Graph } from './Graph'
import { completions } from './terminal'
import { FEATURE, LOGIN_ID, RESET, run, undo, type Repository } from './git'
import { lessons, levels, perLevel, solved, type Lesson } from './lessons'
import { openLesson, type Attempt, type Entry } from './course'

function Text({ value }: { value: string }) {
  return value.split(/(\b(?:main|(?:feature|fix)\/[a-z]+|develop|hotfix|rescue|[a-f0-9]{7}|[a-z]+\.(?:html|css|ts|md))\b)/g)
    .map((part, i) => i % 2 === 0 ? part :
      <code key={i} className={part === 'main' ? 'main' : part.includes('/') ? 'feature' : ''}>{part}</code>)
}

function Task({ repo, lesson, insert, hint, setHint, reset }: {
  repo: Repository, lesson: Lesson, insert: (command: string) => void, hint: number,
  setHint: (n: number) => void, reset: () => void
}) {
  const { hints, goals } = lesson
  const index = lessons.indexOf(lesson)
  return (
    <aside className="panel task">
      <div className="panel-title">
        <h2><Flag />Задание {index + 1} из {lessons.length}</h2>
        <button className="icon-button" onClick={reset} title="Начать заново" aria-label="Начать заново"><RotateCcw /></button>
      </div>
      <div className="task-body">
        <div className="task-level">{levels[Math.floor(index / perLevel)]} · {lesson.minutes} мин</div>
        <h1>{lesson.title}</h1>
        <p><Text value={lesson.description} /></p>
        <ul className="goals" aria-live="polite">
          {goals.map(([label, check]) => {
            const done = check(repo)
            return <li key={label} className={done ? 'done' : ''}>
              <span className="check">{done && <Check />}</span>
              <span><Text value={label} /></span>
            </li>
          })}
        </ul>
        <div className="hints">
          {hint < 0
            ? <button className="show-hint" onClick={() => setHint(0)}><Lightbulb />Показать подсказку</button>
            : <>
              <div className="hint-controls">
                <h2><Lightbulb />Подсказка {hint + 1} из {hints.length}</h2>
                <button className="icon-button" disabled={hint === 0} aria-label="Предыдущая подсказка" onClick={() => setHint(hint - 1)}><ChevronLeft /></button>
                <button className="icon-button" disabled={hint === hints.length - 1} aria-label="Следующая подсказка" onClick={() => setHint(hint + 1)}><ChevronRight /></button>
                <button className="icon-button" aria-label="Скрыть подсказку" onClick={() => setHint(-1)}><X /></button>
              </div>
              <p aria-live="polite">{hints[hint][0]}</p>
              <button className="insert" title="Вставить в терминал" onClick={() => insert(hints[hint][1])}>
                <code>{hints[hint][1]}</code><ArrowDownLeft />
              </button>
            </>}
        </div>
      </div>
    </aside>
  )
}

function Result({ lesson, next, repo, entries, retry }: {
  lesson: Lesson, next?: Lesson, repo: Repository, entries: Entry[], retry: () => void
}) {
  const copied = lesson.id === 'wrong-branch' && repo.branches[FEATURE] !== LOGIN_ID
  return (
    <main className="result wrap">
      <div className="result-title">
        <h1 tabIndex={-1}><CircleCheck />Задание выполнено</h1>
        <div className="result-actions">
          <button className="back" onClick={retry}><RotateCcw />Пройти заново</button>
          <button className="primary" onClick={() => { if (next) openLesson(next); else location.hash = 'course' }}>
            {next ? 'Следующее задание' : 'Карта курса'}<ArrowRight />
          </button>
        </div>
      </div>
      <div className="comparison">
        <section className="panel">
          <div className="panel-title"><h2>До</h2></div>
          <Graph repo={lesson.start} />
        </section>
        <section className="panel">
          <div className="panel-title"><h2>После</h2></div>
          <Graph repo={repo} />
        </section>
      </div>
      <div className="review">
        <section>
          <h2>Твои команды</h2>
          <ol>
            {entries.map(({ command, kind }, index) =>
              <li key={index} className={kind}>
                {command ? <code>{command}</code> : 'Отмена последнего действия'}
                {kind === 'error' && ' (ошибка)'}
                {kind === 'cancel' && ' (отменено)'}
              </li>
            )}
          </ol>
        </section>
        <section>
          <h2>{copied ? 'Почему изменился ID?' : lesson.title}</h2>
          {copied && <p>Изменения из <code className="main">{LOGIN_ID}</code> попали в новый коммит <code className="feature">{repo.branches[FEATURE]}</code>.</p>}
          <p>{!copied && lesson.id === 'wrong-branch'
            ? 'Ветка feature/login сохранила исходный коммит. При переносе указателя ID остаётся прежним.'
            : lesson.takeaway}</p>
        </section>
      </div>
    </main>
  )
}

export default function Exercise({ lesson, next, savedAttempt, update, play }: {
  lesson: Lesson, next?: Lesson, savedAttempt?: Attempt, update: (attempt: Attempt) => void, play: () => void
}) {
  const [session, setSession] = useState(savedAttempt?.session ?? { repo: lesson.start, snapshots: [] })
  const [entries, setEntries] = useState<Entry[]>(savedAttempt?.entries ?? [])
  const [clearedAt, setClearedAt] = useState<number | null>(savedAttempt?.clearedAt ?? null)
  const [hint, setHint] = useState(savedAttempt?.hint ?? -1)
  const [restarting, setRestarting] = useState(false)
  const [options, setOptions] = useState<string[]>([])
  const [warning, setWarning] = useState('')
  const [draft, setDraft] = useState('')
  const [cursor, setCursor] = useState<number | null>(null)
  const saved = useRef('')
  const input = useRef<HTMLInputElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const { repo } = session
  const complete = solved(lesson, repo)

  useEffect(() => {
    update({ session, entries, clearedAt, hint })
  }, [session, entries, clearedAt, hint, update])

  const active = repo.active
  const commands = entries.map(entry => entry.command).filter(Boolean)

  useEffect(() => {
    window.scrollTo(0, 0)
    if (complete) document.querySelector<HTMLElement>('.result h1')?.focus({ preventScroll: true })
    else if (window.matchMedia('(min-width: 901px)').matches) input.current?.focus({ preventScroll: true })
  }, [complete])

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [entries, options.length])

  useEffect(() => {
    if (entries.at(-1)?.command) input.current?.scrollIntoView({ block: 'nearest' })
  }, [entries])

  function fill(command: string) {
    setOptions([])
    setDraft(command)
    setCursor(null)
    input.current?.focus()
  }

  function autocomplete() {
    const matches = options.length ? options : completions(draft, repo)
    if (matches.length === 0) return
    if (matches.length === 1) {
      fill(matches[0])
      return
    }
    if (options.length) {
      setDraft(matches[(matches.indexOf(draft) + 1) % matches.length])
      setCursor(null)
    } else {
      setOptions(matches)
    }
    input.current?.focus()
  }

  function submit(confirmed = false) {
    const command = draft.trim()
    if (!command) return
    if (command === 'clear') {
      setEntries([...entries, { command, kind: 'ok', output: '' }])
      setClearedAt(entries.length + 1)
      fill('')
      return
    }
    const response = run(session, command, confirmed)
    if (response.kind === 'confirm') {
      setWarning(response.output)
      return
    }
    setWarning('')
    if (session !== response.session) play()
    setSession(response.session)
    setEntries([...entries, { command, kind: response.kind, output: response.output }])
    fill('')
  }

  function cancelReset() {
    setWarning('')
    setEntries([...entries, { command: draft.trim(), kind: 'cancel', output: 'Сброс отменён.' }])
    fill('')
  }

  function undoAction() {
    const previous = undo(session)
    setSession(previous)
    setEntries([...entries, { command: '', kind: 'undo', output: `Действие отменено. HEAD → ${previous.repo.active}` }])
    setCursor(null)
    play()
    input.current?.focus({ preventScroll: true })
  }

  function retry() {
    setSession({ repo: lesson.start, snapshots: [] })
    setEntries([])
    setHint(-1)
    setWarning('')
    setClearedAt(null)
    setRestarting(false)
    fill('')
    play()
  }

  if (complete) return <Result lesson={lesson} next={next} entries={entries} repo={repo} retry={retry} />

  return (
    <main className="workspace wrap">
      <Task repo={repo} lesson={lesson} insert={fill} hint={hint} setHint={setHint} reset={() => setRestarting(true)} />
      {restarting && <Dialog title="Начать задание заново?" close={() => setRestarting(false)}>
        <p>Граф и история команд этой попытки сбросятся. Пройденные задания сохранятся.</p>
        <div className="confirm">
          <button className="secondary" onClick={() => setRestarting(false)}>Отмена</button>
          <button className="primary" onClick={retry}>Начать заново</button>
        </div>
      </Dialog>}
      <section className="panel graph-panel">
        <div className="panel-title">
          <h2><GitFork className="rotate-icon" />Граф коммитов</h2>
          <button className="undo-button" disabled={!session.snapshots.length}
            onClick={undoAction} aria-label="Отменить последнее действие" title="Отменить последнее действие">
            <Undo2 />Отменить<span> последнее действие</span>
          </button>
        </div>
        <Graph repo={repo} />
      </section>
      <section className="panel terminal">
        <div className="panel-title">
          <h2><Terminal />Терминал</h2>
          <span className={active === 'main' ? 'main' : 'feature'}><GitBranch />{active}</span>
        </div>
        <div ref={log} className="log" tabIndex={0} role="log" aria-label="История терминала">
          {clearedAt === null && <p>Учебный репозиторий готов. Команды работают только в симуляторе.</p>}
          {entries.slice(clearedAt ?? 0).map(({ command, output, kind }, i) => <div key={i + (clearedAt ?? 0)}>
            {command && <p><span className="prompt">$</span> {command}</p>}
            <p className={kind}>{output}</p>
          </div>)}
          {options.length > 0 && <div className="completions">
            {options.map(option => <button key={option} tabIndex={-1} aria-pressed={option === draft}
              onMouseDown={event => event.preventDefault()} onClick={() => fill(option)}>
              {option.trim().replace(/^git (?:switch |cherry-pick )?/, '')}
            </button>)}
          </div>}
        </div>
        <form className="command-line" onSubmit={event => { event.preventDefault(); submit() }}>
          <label htmlFor="command" className="prompt">$</label>
          <input ref={input} id="command" aria-label="Команда Git" placeholder="Введи команду Git" autoComplete="off"
            autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go"
            value={draft} onChange={event => { setDraft(event.target.value); setCursor(null); setOptions([]) }}
            onBlur={() => setOptions([])}
            onKeyDown={event => {
              if (event.ctrlKey && event.code === 'KeyL') {
                event.preventDefault()
                setClearedAt(entries.length)
                setOptions([])
                return
              }
              if (event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
                event.preventDefault()
                autocomplete()
                return
              }
              if (event.key === 'Escape') setOptions([])
              if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
              event.preventDefault()
              setOptions([])
              if (cursor === null) saved.current = draft
              const next = Math.max(0, (cursor ?? commands.length) + (event.key === 'ArrowUp' ? -1 : 1))
              setCursor(next < commands.length ? next : null)
              setDraft(commands[next] ?? saved.current)
            }} />
          <button type="button" className="tab-key" aria-label="Дополнить команду" title="Дополнить команду (Tab)"
            onMouseDown={event => event.preventDefault()} onClick={autocomplete}>Tab</button>
          <button type="submit" disabled={!draft.trim()} aria-label="Выполнить команду">Enter <CornerDownLeft /></button>
        </form>
      </section>
      {warning && <Dialog title="Подтвердить сброс?" close={cancelReset}>
        <code className="reset-command">{RESET}</code>
        <p>{warning} Здесь команда меняет только симуляцию.</p>
        <p>В реальном Git такой сброс может удалить незакоммиченные правки.</p>
        <div className="confirm">
          <button className="secondary" onClick={cancelReset}>Отмена</button>
          <button className="primary" onClick={() => submit(true)}>Выполнить reset <ArrowRight /></button>
        </div>
      </Dialog>}
    </main>
  )
}
