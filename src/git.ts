export const FEATURE = 'feature/login'
export type Branch = string
export const BASE_ID = 'a13f9c2'
export const LOGIN_ID = 'b7e4d91'
export const RESET = 'git reset --hard HEAD~1'
export const SOFT_RESET = 'git reset --soft HEAD~1'

export interface Commit {
  id: string
  parent: string | null
  mergeParent?: string
  message: string
  files: string[]
}

export interface Repository {
  commits: Record<string, Commit>
  branches: Record<string, string>
  active: string
  working: string[]
  staged: string[]
  stash: string[][]
  previous?: string
}

export interface Session {
  repo: Repository
  snapshots: Repository[]
}

export const base: Commit = { id: BASE_ID, parent: null, message: 'Создал проект', files: [] }

export function repository(tips: Record<string, Commit>, active = 'main', extra: Commit[] = []): Repository {
  return {
    active, working: [], staged: [], stash: [],
    branches: Object.fromEntries(Object.entries(tips).map(([name, commit]) => [name, commit.id])),
    commits: Object.fromEntries([base, ...extra, ...Object.values(tips)].map(c => [c.id, c])),
  }
}

export const initial: Session = {
  repo: repository({
    main: { id: LOGIN_ID, parent: BASE_ID, message: 'Добавил форму входа', files: ['login.html'] },
    [FEATURE]: base,
  }),
  snapshots: [],
}

export function history(repo: Repository, branch = repo.active) {
  const commits: Commit[] = []
  const seen = new Set<string>()
  function visit(id?: string | null) {
    if (!id || seen.has(id)) return
    seen.add(id)
    const commit = repo.commits[id]
    visit(commit.mergeParent)
    visit(commit.parent)
    commits.push(commit)
  }
  visit(repo.branches[branch])
  return commits.reverse()
}

export const clean = (repo: Repository) => !repo.working.length && !repo.staged.length

export function progress(repo: Repository) {
  const feature = repo.commits[repo.branches[FEATURE]]
  const hasLogin = !!feature?.files.includes('login.html')
  const mainRestored = repo.branches.main === BASE_ID
  return { hasLogin, mainRestored, complete: hasLogin && mainRestored }
}

export function undo(session: Session): Session {
  const repo = session.snapshots.at(-1)
  return repo ? { repo, snapshots: session.snapshots.slice(0, -1) } : session
}

interface Response {
  session: Session
  kind: 'ok' | 'error' | 'confirm'
  output: string
}

function nextId(commits: Repository['commits']) {
  let n = 0xc84a1fe
  while (commits[n.toString(16)]) n += 0x253a79
  return n.toString(16)
}

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])]
const without = (a: string[], b: string[]) => a.filter(file => !b.includes(file))

function applyDelta(files: string[], from: Commit, to: Commit) {
  return union(without(files, without(from.files, to.files)), without(to.files, from.files))
}

export function run(session: Session, input: string, confirmed = false): Response {
  const { repo, snapshots } = session
  const { active, branches, commits, working, staged, stash } = repo
  const tip = commits[branches[active]]
  const names = Object.keys(branches)
  const command = input.trim().replace(/\s+/g, ' ')
  const error = (output: string): Response => ({ session, kind: 'error', output })
  const ok = (output: string, changes?: Partial<Repository>): Response => ({
    session: changes ? { repo: { ...repo, ...changes }, snapshots: [...snapshots, repo] } : session,
    kind: 'ok', output,
  })
  const move = (id: string) => ({ ...branches, [active]: id })
  const save = (commit: Commit, changes: Partial<Repository> = {}) =>
    ok(`[${active} ${commit.id}] ${commit.message}`, {
      commits: { ...commits, [commit.id]: commit }, branches: move(commit.id), ...changes,
    })
  const missing = (name: string) => error(`Ветки «${name}» нет. Посмотри список через git branch.`)
  const dirty = () => error('Сначала сохрани правки в коммите или отложи через git stash.')
  function resolve(prefix: string): Commit | string {
    if (prefix === 'HEAD') return tip
    const matches = Object.values(commits).filter(c => c.id.startsWith(prefix.toLowerCase()))
    if (!matches.length) return `Коммит «${prefix}» не найден. Проверь ID на графе или в git log --oneline.`
    if (prefix.length < 4 || matches.length > 1) return 'Уточни ID коммита. Введи не менее четырёх символов.'
    return matches[0]
  }

  switch (command) {
    case 'git status':
      return ok([`Текущая ветка: ${active}`,
        staged.length && 'В индексе: ' + staged.join(', '),
        working.length && 'Не в индексе: ' + working.join(', '),
        clean(repo) && 'Рабочее дерево чистое. Нечего коммитить.',
        stash.length && 'Записей в stash: ' + stash.length,
      ].filter(Boolean).join('\n'))
    case 'git branch':
      return ok(names.map(name => (active === name ? '* ' : '  ') + name).join('\n'))
    case 'git log --oneline':
      return ok(history(repo).map(({ id, message }) => {
        const refs = names.filter(name => branches[name] === id)
          .map(name => name === active ? 'HEAD -> ' + name : name)
        return `${id} ${refs.length ? '(' + refs.join(', ') + ') ' : ''}${message}`
      }).join('\n'))
    case 'git reflog': {
      const ids = [repo, ...snapshots.slice().reverse()].map(r => r.branches[r.active])
      if (repo.previous) ids.push(repo.previous)
      return ok(ids.filter((id, i) => ids[i - 1] !== id)
        .map((id, i) => `${id} HEAD@{${i}} ${commits[id].message}`).join('\n'))
    }
    case RESET:
    case SOFT_RESET: {
      if (!tip.parent) return error('У первого коммита нет родителя. Отступить на один коммит нельзя.')
      if (command === RESET && !confirmed) return { session, kind: 'confirm', output: `Ветка ${active} вернётся на коммит ${tip.parent}.` }
      const parent = commits[tip.parent]
      if (command === SOFT_RESET && (tip.mergeParent || without(parent.files, tip.files).length || !clean(repo))) {
        return error('В этом тренажёре мягкий сброс доступен для обычного коммита при чистом рабочем дереве.')
      }
      return ok(`${active} указывает на ${parent.id}.`, {
        branches: move(parent.id), working: [],
        staged: command === RESET ? [] : without(tip.files, parent.files),
      })
    }
    case 'git stash':
    case 'git stash push':
      if (clean(repo)) return error('Нет правок для stash.')
      return ok('Правки отложены в stash.', { stash: [union(working, staged), ...stash], staged: [], working: [] })
    case 'git stash pop':
      if (!stash.length) return error('В stash нет отложенных изменений.')
      if (!clean(repo) || stash[0].some(file => tip.files.includes(file))) return dirty()
      return ok('Восстановлены правки: ' + stash[0].join(', '), { working: stash[0], stash: stash.slice(1) })
    case 'git switch': return error('Укажи название ветки после git switch.')
    case 'git cherry-pick': return error('Укажи ID коммита после git cherry-pick.')
  }

  const create = command.match(/^git (branch|switch -c) ([^\s-]\S*)(?: (\S+))?$/)
  if (create) {
    const [, action, name, start] = create
    if (!/^[\w][\w./-]*$/.test(name) || /\.\.|\/\/|[./]$|\.lock$/.test(name) || name === 'HEAD' || name in Object.prototype) {
      return error('Некорректное имя ветки. Попробуй имя вида feature/menu.')
    }
    if (names.includes(name)) return error(`Ветка ${name} уже существует.`)
    const source = !start ? tip : names.includes(start) ? commits[branches[start]] : resolve(start)
    if (typeof source === 'string') return error(source)
    const switches = action === 'switch -c'
    if (switches && source.id !== tip.id && !clean(repo)) return dirty()
    return ok(`Создана ветка ${name} на ${source.id}.${switches ? ' HEAD → ' + name : ''}`,
      { branches: { ...branches, [name]: source.id }, active: switches ? name : active })
  }

  const target = command.match(/^git switch (\S+)$/)?.[1]
  if (target) {
    if (!names.includes(target)) return missing(target)
    if (target === active) return ok(`Ты уже на ветке ${active}.`)
    const next = commits[branches[target]]
    if ([...working, ...staged].some(file => next.files.includes(file) !== tip.files.includes(file))) return dirty()
    return ok(`Текущая ветка: ${target}`, { active: target })
  }

  const remove = command.match(/^git branch -d (\S+)$/)?.[1]
  if (remove) {
    if (!names.includes(remove)) return missing(remove)
    if (remove === active) return error('Нельзя удалить текущую ветку. Сначала переключись на другую.')
    if (!history(repo).some(commit => commit.id === branches[remove])) return error('Ветка ещё не слита с текущей.')
    const next = { ...branches }
    delete next[remove]
    return ok(`Ветка ${remove} удалена.`, { branches: next })
  }

  const stage = command.match(/^git (add|restore --staged) (\S+)$/)
  if (stage) {
    const add = stage[1] === 'add'
    const source = add ? working : staged
    const files = stage[2] === '.' ? source : source.filter(name => name === stage[2])
    if (!files.length) return error('Нет подходящих изменений. Проверь имена файлов через git status.')
    return add
      ? ok('Добавлено в индекс: ' + files.join(', '), { working: without(working, files), staged: union(staged, files) })
      : ok('Убрано из индекса: ' + files.join(', '), { staged: without(staged, files), working: union(working, files) })
  }

  const write = command.match(/^git commit( --amend)? -m (?:"([^"]+)"|'([^']+)'|([^\s"']+))$/)
  if (write) {
    const amend = !!write[1]
    if (!amend && !staged.length) return error('Индекс пуст. Сначала добавь изменения через git add.')
    const message = (write[2] ?? write[3] ?? write[4]).trim()
    if (!message) return error('Укажи непустое сообщение коммита.')
    return save({ ...(amend ? tip : {}), id: nextId(commits), parent: amend ? tip.parent : tip.id,
      message, files: union(tip.files, staged) }, { staged: [] })
  }
  if (command.startsWith('git commit')) return error('Укажи сообщение, например git commit -m "Добавил меню".')

  const replay = command.match(/^git (cherry-pick|revert) (\S+)$/)
  if (replay) {
    if (!clean(repo)) return dirty()
    const source = resolve(replay[2])
    if (typeof source === 'string') return error(source)
    if (!source.parent || source.mergeParent) return error('Выбери обычный коммит с одним родителем.')
    const parent = commits[source.parent]
    const revert = replay[1] === 'revert'
    const files = revert ? applyDelta(tip.files, source, parent) : applyDelta(tip.files, parent, source)
    if (!without(files, tip.files).length && !without(tip.files, files).length) {
      return error(`В ${active} нет изменений для применения. Проверь текущую ветку через git branch.`)
    }
    return save({ id: nextId(commits), parent: tip.id, files,
      message: revert ? `Отмена «${source.message}»` : source.message })
  }

  const integrate = command.match(/^git (merge|merge --no-ff|rebase) (\S+)$/)
  if (integrate) {
    const [, operation, name] = integrate
    if (!names.includes(name)) return missing(name)
    if (!clean(repo)) return dirty()
    const other = commits[branches[name]]
    const upstream = new Set(history(repo, name))
    const local = history(repo)
    const common = local.find(c => upstream.has(c))
    if (!common) return error('У этих веток нет общего предка.')
    if (common === other) return ok('Текущая ветка уже содержит эти коммиты.')
    if (common === tip && operation !== 'merge --no-ff') {
      return ok(`Fast-forward: ${active} → ${other.id}`, { branches: move(other.id) })
    }
    if (operation === 'rebase') {
      let parent = other
      const next = { ...commits }
      for (const original of local.filter(c => !upstream.has(c)).reverse()) {
        if (!original.parent || original.mergeParent) return error('В тренажёре можно переносить только линейную историю.')
        const files = applyDelta(parent.files, commits[original.parent], original)
        if (!without(files, parent.files).length && !without(parent.files, files).length) continue
        parent = { ...original, parent: parent.id, id: nextId(next), files }
        next[parent.id] = parent
      }
      return ok(`Ветка ${active} перенесена на ${name}.`, { commits: next, branches: move(parent.id) })
    }
    return save({ id: nextId(commits), parent: tip.id, mergeParent: other.id,
      files: applyDelta(tip.files, common, other), message: `Слияние ${name} в ${active}` })
  }
  return error('Команда не поддерживается. Открой справочник команд и проверь синтаксис.')
}
