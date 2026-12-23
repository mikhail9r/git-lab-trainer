import { base, clean, FEATURE, initial, LOGIN_ID, progress, repository, RESET, SOFT_RESET, type Commit, type Repository } from './git.ts'

type Goal = [label: string, check: (repo: Repository) => boolean]
export interface Lesson {
  id: string
  title: string
  focus: string
  minutes: number
  description: string
  start: Repository
  goals: Goal[]
  hints: [string, string][]
  takeaway: string
}

export const levels = ['Начальный', 'Базовый', 'Средний', 'Продвинутый']
export const perLevel = 5
export const solved = (lesson: Lesson, repo: Repository) => lesson.goals.every(([, test]) => test(repo))

const commit = (id: string, message: string, file: string, parent = base): Commit =>
  ({ id, message, parent: parent.id, files: [...parent.files, file] })
const at = (repo: Repository, name = 'main') => repo.commits[repo.branches[name]]
const on = (name: string): Goal => ['Переключись на ' + name, repo => repo.active === name]
const unchanged = (tip: Commit): Goal => ['Оставь main на ' + tip.id, repo => repo.branches.main === tip.id]
const tidy: Goal = ['Оставь индекс и рабочую папку чистыми', clean]
const startsAt = (name: string, tip: Commit): Goal =>
  [`Создай ${name} на коммите ${tip.id}`, repo => repo.branches[name] === tip.id]
const status: [string, string] = ['Посмотри, какие изменения уже попали в индекс.', 'git status']
const branches: [string, string] = ['Звёздочка показывает текущую ветку. Посмотри, какие есть ещё.', 'git branch']
const log: [string, string] = ['Посмотри ID и сообщения коммитов текущей ветки.', 'git log --oneline']
const go = (name: string): [string, string] => [`Переключи HEAD на ветку ${name}.`, 'git switch ' + name]
const closeBranch = (name: string): [string, string] =>
  ['Удали уже слитую ветку. Её коммиты останутся в истории.', 'git branch -d ' + name]
const add = (file: string): [string, string] => ['Подготовь к коммиту файл ' + file + '.', 'git add ' + file]
const save = (message: string): [string, string] =>
  ['Создай коммит из содержимого индекса.', `git commit -m "${message}"`]
const stash: [string, string] = ['Временно отложи правки, чтобы очистить рабочую папку.', 'git stash']
const pop: [string, string] = ['Примени последние отложенные изменения и убери их из stash.', 'git stash pop']
const unstage = (file: string): [string, string] =>
  [`Убери ${file} из индекса. В рабочей папке правки сохранятся.`, 'git restore --staged ' + file]

const menu = 'feature/menu'
const search = 'feature/search'
const payment = 'feature/pay'
const starter = commit('d38a024', 'Настроил сборку', 'build.js')
const typo = commit('efa239d', 'Добавил поикс', 'search.ts')
const found = commit('e43c287', 'Добавил поиск', 'search.ts')
const logo = commit('f41b60e', 'Исправил логотип', 'logo.svg')
const page = commit('d531bea', 'Обновил страницу', 'home.html', logo)
const docs = commit('d62b3e8', 'Обновил инструкцию', 'readme.md')
const fix = commit('f7a20cb', 'Исправил оплату', 'pay.ts')
const sale = commit('e45f03a', 'Добавил скидки', 'sale.ts', fix)
const debug = commit('ecdc421', 'Включил отладку', 'debug.ts', found)
const bug = commit('b197ded', 'Скрыл корзину', 'cart.css')
const afterBug = commit('a61c093', 'Обновил контакты', 'contacts.html', bug)
const cart = commit('d15e1a2', 'Добавил корзину', 'cart.ts')
const filters = commit('f503dc1', 'Добавил фильтры', 'filter.ts', found)
const lost = commit('e78c053', 'Сверстал профиль', 'profile.html')
const mixed = { ...commit('d61db4c', 'Поиск и документация', 'search.ts'), files: ['search.ts', 'readme.md'] }
const receipt = commit('b2c37f9', 'Добавил чек', 'receipt.ts', fix)

function copiedPair(repo: Repository, tip: Commit | undefined, first: Commit, second: Commit) {
  const parent = tip?.parent && repo.commits[tip.parent]
  return !!parent && !tip?.mergeParent && !parent.mergeParent && parent.parent === docs.id &&
    parent.message === first.message && tip.message === second.message &&
    first.files.every(file => parent.files.includes(file)) && second.files.every(file => tip.files.includes(file))
}

export const lessons: Lesson[] = [
  {
    id: 'switch', title: 'Найди нужную ветку', focus: 'git switch', minutes: 2,
    description: 'Форма входа готова в feature/login. Сейчас ты на main. Перейди к форме, не меняя историю.',
    start: repository({ main: base, [FEATURE]: initial.repo.commits[LOGIN_ID] }),
    goals: [on(FEATURE), ['Сохрани указатели обеих веток', r => r.branches.main === base.id && r.branches[FEATURE] === LOGIN_ID]],
    hints: [branches, go(FEATURE)],
    takeaway: 'HEAD показывает, на какой ветке ты работаешь. При переключении сами ветки остаются на прежних коммитах.',
  },
  {
    id: 'new-branch', title: 'Отдельная ветка для меню', focus: 'git switch -c', minutes: 2,
    description: 'Перед разработкой меню создай ветку от текущего состояния main и сделай её активной.',
    start: repository({ main: starter }),
    goals: [startsAt(menu, starter), on(menu), unchanged(starter)],
    hints: [log, ['Флаг -c создаст ветку на текущем коммите и сразу переключит на неё.', 'git switch -c feature/menu']],
    takeaway: 'Две ветки могут указывать на один коммит. Следующий коммит передвинет только активную ветку.',
  },
  {
    id: 'commit', title: 'Первый коммит', focus: 'git add · git commit', minutes: 3,
    description: 'Разметка меню уже изменена в index.html. Включи её в новый коммит на feature/menu. Сообщение выбери сам.',
    start: { ...repository({ main: base, [menu]: base }, menu), working: ['index.html'] },
    goals: [['Сохрани index.html в feature/menu', r => at(r, menu)?.parent === base.id && at(r, menu).files.includes('index.html')], unchanged(base), tidy],
    hints: [status, add('index.html'), save('Добавил меню')],
    takeaway: 'Индекс хранит подготовленные изменения. Команда git add поместила туда разметку, а git commit сохранила снимок в истории ветки.',
  },
  {
    id: 'unstage', title: 'Лишний файл в индексе', focus: 'git restore --staged', minutes: 4,
    description: 'В индекс попали корзина и временная отладка. Закоммить только cart.ts в main. Сохрани правки debug.ts для дальнейшей работы.',
    start: { ...repository({ main: base }), staged: ['cart.ts', 'debug.ts'] },
    goals: [['Включи в коммит только cart.ts', r => at(r)?.parent === base.id && at(r).files.join() === 'cart.ts'],
      ['Оставь debug.ts вне индекса', r => r.working.includes('debug.ts') && !r.staged.length]],
    hints: [status, unstage('debug.ts'), save('Добавил корзину')],
    takeaway: 'Флаг --staged меняет только индекс. Правки в debug.ts остались в рабочей папке и не попали в коммит.',
  },
  {
    id: 'amend', title: 'Опечатка в истории', focus: 'git commit --amend', minutes: 3,
    description: 'В последнем локальном коммите опечатка. Исправь сообщение на «Добавил поиск» и сохрани прежнее число коммитов в main.',
    start: repository({ main: typo }),
    goals: [['Исправь сообщение на «Добавил поиск»', r => at(r)?.message === found.message],
      ['Сохрани родителя и правки поиска', r => at(r)?.parent === base.id && at(r).files.join() === 'search.ts' && !at(r).mergeParent]],
    hints: [log, ['Замени последний коммит с исправленным сообщением.', 'git commit --amend -m "Добавил поиск"']],
    takeaway: 'При --amend Git создаёт замену с тем же родителем. Сообщение входит в данные коммита, поэтому изменился и ID.',
  },
  {
    id: 'fast-forward', title: 'Поиск готов к выпуску', focus: 'git merge', minutes: 3,
    description: 'Ветка feature/search впереди main на один коммит. Доставь поиск в main без дополнительного коммита слияния.',
    start: repository({ main: base, [search]: found }, search),
    goals: [['Передвинь main на ' + found.id, r => r.branches.main === found.id], ['Сохрани feature/search на месте', r => r.branches[search] === found.id]],
    hints: [go('main'), ['Влей готовую ветку в текущую. Общая история позволяет просто передвинуть main.', 'git merge feature/search']],
    takeaway: 'Такое слияние называют fast-forward. Старый конец main был предком новой вершины, поэтому Git просто сдвинул указатель.',
  },
  {
    id: 'delete', title: 'Уборка после слияния', focus: 'git branch -d', minutes: 2,
    description: 'Исправление логотипа уже попало в main. Удали локальную ветку fix/logo, сохранив общую историю.',
    start: repository({ main: page, 'fix/logo': logo }, 'fix/logo'),
    goals: [['Удали ветку fix/logo', r => !r.branches['fix/logo']], unchanged(page), on('main')],
    hints: [go('main'), closeBranch('fix/logo')],
    takeaway: 'Удалился только указатель fix/logo. Коммит с логотипом доступен через историю main.',
  },
  {
    id: 'stash', title: 'Срочное переключение', focus: 'git stash', minutes: 3,
    description: 'Меню ещё не готово, но нужно перейти на main. Убери правки menu.css в stash без нового коммита.',
    start: { ...repository({ main: base, [menu]: starter }, menu), working: ['menu.css'] },
    goals: [['Отложи menu.css в stash', r => r.stash.flat().includes('menu.css') && r.branches[menu] === starter.id],
      on('main'), tidy],
    hints: [status, stash, go('main')],
    takeaway: 'Stash хранит временные правки отдельно от веток. Можно работать на main и позже вернуть сохранённые изменения.',
  },
  {
    id: 'stash-pop', title: 'Верни отложенные стили', focus: 'git stash pop', minutes: 5,
    description: 'Стили формы входа ждут в stash. Создай feature/login от main и закоммить стили в новой ветке.',
    start: { ...repository({ main: base }), stash: [['login.css']] },
    goals: [['Сохрани login.css в feature/login', r => at(r, FEATURE)?.files.includes('login.css') && at(r, FEATURE).parent === base.id],
      ['Освободи stash и очисти рабочую папку', r => !r.stash.length && clean(r)], unchanged(base)],
    hints: [['Подготовь ветку для стилей.', 'git switch -c feature/login'], pop, add('login.css'), save('Оформил форму входа')],
    takeaway: 'Команда git stash pop восстановила правки в текущей ветке. Чтобы они попали в историю, потребовался отдельный коммит.',
  },
  {
    id: 'merge', title: 'Две линии разработки', focus: 'git merge', minutes: 4,
    description: 'В main обновилась инструкция, а в feature/search появился поиск. Объедини обе истории на main.',
    start: repository({ main: docs, [search]: found }, search),
    goals: [['Создай слияние на main', r => at(r)?.parent === docs.id && at(r).mergeParent === found.id],
      ['Сохрани feature/search', r => r.branches[search] === found.id]],
    hints: [go('main'), ['Влей ветку с поиском. Изменения затрагивают разные файлы.', 'git merge feature/search']],
    takeaway: 'Ветки разошлись после общего коммита. У результата слияния два родителя, через них доступны обе линии истории.',
  },
  {
    id: 'pick', title: 'Исправление без скидок', focus: 'git cherry-pick', minutes: 4,
    description: 'В develop есть исправление оплаты и незавершённые скидки. Забери в main только исправление, сохранив инструкцию.',
    start: repository({ main: docs, develop: sale }, 'develop', [fix]),
    goals: [['Примени только исправление оплаты', r => at(r)?.parent === docs.id && at(r).files.includes('pay.ts') && !at(r).files.includes('sale.ts')],
      ['Оставь develop без изменений', r => r.branches.develop === sale.id]],
    hints: [log, go('main'), ['Примени коммит с исправлением оплаты по его ID.', 'git cherry-pick ' + fix.id]],
    takeaway: 'Cherry-pick копирует разницу с родителем выбранного коммита. Более поздние изменения со скидками остались в develop.',
  },
  {
    id: 'reset', title: 'Убери отладочный коммит', focus: 'git reset --hard', minutes: 3,
    description: 'Последний локальный коммит включает отладку. Удали его из истории feature/search, сохранив сам поиск. Несохранённых правок нет.',
    start: repository({ main: base, [search]: debug }, 'main', [found]),
    goals: [['Верни feature/search на ' + found.id, r => r.branches[search] === found.id], unchanged(base)],
    hints: [go(search), log, ['Перемести текущую ветку на один коммит назад. Сначала прочитай предупреждение.', RESET]],
    takeaway: 'HEAD~1 обозначает первого родителя текущего коммита. Ветка сдвинулась назад, а прежний коммит пока доступен по ID.',
  },
  {
    id: 'revert', title: 'Верни корзину на сайт', focus: 'git revert', minutes: 4,
    description: 'Коммит «Скрыл корзину» оказался ошибкой. Отмени его новым коммитом на main. Обновлённые контакты должны остаться.',
    start: repository({ main: afterBug }, 'main', [bug]),
    goals: [['Сохрани прежнюю историю main', r => at(r)?.parent === afterBug.id],
      ['Отмени скрытие и сохрани контакты', r => at(r)?.files.join() === 'contacts.html']],
    hints: [log, ['Передай ID коммита, который скрыл корзину.', 'git revert ' + bug.id]],
    takeaway: 'Revert добавляет обратное изменение поверх текущего состояния. Исходный коммит и все последующие коммиты сохраняются.',
  },
  {
    id: 'wrong-branch', title: 'Закоммитил не в ту ветку', focus: 'cherry-pick · reset', minutes: 5,
    description: 'Коммит «Добавил форму входа» по ошибке попал в main. Исправь историю двух веток в учебном репозитории.',
    start: initial.repo,
    goals: [['Перенеси изменение в feature/login', r => progress(r).hasLogin], ['Верни main на коммит ' + base.id, r => progress(r).mainRestored]],
    hints: [['Изучи историю main. Найди ID коммита с сообщением «Добавил форму входа».', 'git log --oneline'],
      go(FEATURE), ['Примени изменение из ошибочного коммита в текущей ветке.', 'git cherry-pick ' + LOGIN_ID],
      go('main'), ['Верни main на один коммит назад. В реальном Git такой сброс может удалить незакоммиченные правки.', RESET]],
    takeaway: 'Git вычисляет ID по содержимому коммита и его метаданным, включая время создания. Даже если код совпадает, разные метаданные дают разные ID.',
  },
  {
    id: 'no-ff', title: 'Сохрани точку слияния', focus: 'git merge --no-ff', minutes: 4,
    description: 'Ветка feature/cart готова. Команда хочет видеть в main отдельный коммит слияния даже при линейной истории.',
    start: repository({ main: base, 'feature/cart': cart }),
    goals: [['Создай коммит с двумя родителями', r => at(r)?.parent === base.id && at(r).mergeParent === cart.id],
      ['Сохрани ветку feature/cart', r => r.branches['feature/cart'] === cart.id]],
    hints: [branches, ['Запрети fast-forward с помощью флага --no-ff.', 'git merge --no-ff feature/cart']],
    takeaway: 'Флаг --no-ff создал явную точку слияния. По второму родителю видно, какая ветка была включена в main.',
  },
  {
    id: 'rebase', title: 'Перенеси поиск на новую базу', focus: 'git rebase', minutes: 5,
    description: 'Пока ты добавлял поиск и фильтры, в main обновилась инструкция. Перенеси оба коммита feature/search поверх main в прежнем порядке.',
    start: repository({ main: docs, [search]: filters }, 'main', [found]),
    goals: [['Построй линейную историю поиска поверх main', r => copiedPair(r, at(r, search), found, filters)], unchanged(docs)],
    hints: [go(search), log, ['Пересобери текущую ветку на вершине main.', 'git rebase main']],
    takeaway: 'Rebase по порядку применил два изменения поверх новой базы. У копий другие родители и ID, а указатель main не сдвинулся.',
  },
  {
    id: 'rescue', title: 'Найди потерянный коммит', focus: 'git reflog · git branch', minutes: 5,
    description: 'После сброса пропал коммит «Сверстал профиль». Найди его в журнале HEAD и создай на нём ветку rescue.',
    start: { ...repository({ main: base }, 'main', [lost]), previous: lost.id },
    goals: [['Восстанови профиль в rescue с исходным ID', r => r.branches.rescue === lost.id], on('rescue'), unchanged(base)],
    hints: [['Посмотри, на каких коммитах раньше находился HEAD.', 'git reflog'],
      ['Поставь указатель rescue на найденный коммит.', 'git branch rescue ' + lost.id], go('rescue')],
    takeaway: 'Журнал reflog хранит недавние положения HEAD. Новая ветка снова сделала старый коммит достижимым, сохранив его исходный ID.',
  },
  {
    id: 'urgent', title: 'Хотфикс посреди работы', focus: 'stash · cherry-pick', minutes: 6,
    description: 'В feature/menu есть незаконченные правки menu.css. Доставь исправление оплаты из hotfix в main и вернись к меню с теми же правками.',
    start: { ...repository({ main: docs, [menu]: starter, hotfix: fix }, menu), working: ['menu.css'] },
    goals: [['Примени исправление поверх main', r => at(r)?.parent === docs.id && at(r).files.includes('pay.ts')],
      ['Вернись к исходной feature/menu', r => r.active === menu && r.branches[menu] === starter.id],
      ['Восстанови menu.css и освободи stash', r => r.working.includes('menu.css') && !r.stash.length]],
    hints: [stash, go('main'), ['Возьми исправление по ID с графа.', 'git cherry-pick ' + fix.id], go(menu), pop],
    takeaway: 'Временные правки остались за пределами коммитов. В main попало только исправление, а незавершённое меню снова доступно для работы.',
  },
  {
    id: 'split', title: 'Раздели смешанный коммит', focus: 'git reset --soft', minutes: 7,
    description: 'В одном локальном коммите смешаны поиск и инструкция. Раздели его на два коммита в main. Сначала код, затем документация.',
    start: repository({ main: mixed }),
    goals: [['Сохрани search.ts первым коммитом после базы', r => {
      const first = r.commits[at(r)?.parent ?? '']
      return first?.parent === base.id && first.files.join() === 'search.ts' && !first.mergeParent
    }], ['Добавь readme.md вторым коммитом', r => at(r)?.files.includes('readme.md') && !at(r).mergeParent && at(r).id !== mixed.id], tidy],
    hints: [['Сдвинь main назад, сохранив обе правки в индексе.', SOFT_RESET], unstage('readme.md'),
      save('Добавил поиск'), add('readme.md'), save('Описал поиск')],
    takeaway: 'Мягкий сброс сохранил изменения в индексе. Поочерёдная подготовка файлов позволила разбить работу на два независимых шага.',
  },
  {
    id: 'release', title: 'Подготовь релиз', focus: 'rebase · merge · branch', minutes: 8,
    description: 'Перенеси оплату и чек поверх актуальной main. Влей feature/pay отдельным коммитом слияния, затем удали рабочую ветку.',
    start: repository({ main: docs, [payment]: receipt }, 'main', [fix]),
    goals: [['Перенеси оба изменения поверх инструкции', r => copiedPair(r, at(r, payment), fix, receipt) ||
      copiedPair(r, r.commits[at(r)?.mergeParent ?? ''], fix, receipt)],
      ['Создай слияние на main после ' + docs.id, r => at(r)?.parent === docs.id && !!at(r).mergeParent],
      ['Удали feature/pay после слияния', r => !r.branches[payment] && r.active === 'main']],
    hints: [go(payment), ['Перенеси коммиты оплаты поверх обновлённой инструкции.', 'git rebase main'], go('main'),
      ['Оставь в main отдельный коммит слияния.', 'git merge --no-ff feature/pay'], closeBranch(payment)],
    takeaway: 'Оба изменения основаны на актуальной main. Коммит слияния сохранил линию разработки, поэтому рабочую ветку можно было удалить.',
  },
]
