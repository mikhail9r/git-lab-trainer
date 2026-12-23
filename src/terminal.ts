import { RESET, SOFT_RESET, type Repository } from './git'

export const commands = [
  ['git status', 'Показать текущую ветку и состояние правок.'],
  ['git branch', 'Показать ветки. Звёздочкой отмечена текущая.'],
  ['git log --oneline', 'Вывести ID и сообщения коммитов текущей ветки.'],
  ['git switch <ветка>', 'Переключить HEAD на другую ветку.'],
  ['git switch -c <ветка>', 'Создать ветку и сразу перейти на неё.'],
  ['git branch <ветка> [ID]', 'Создать ветку на текущем или указанном коммите.'],
  ['git branch -d <ветка>', 'Удалить ветку, уже слитую с текущей.'],
  ['git add <файл>', 'Подготовить правки к коммиту. Точка вместо имени добавит все файлы.'],
  ['git restore --staged <файл>', 'Убрать файл из индекса и сохранить правки.'],
  ['git commit -m "Сообщение"', 'Создать коммит из подготовленных правок.'],
  ['git commit --amend -m "Сообщение"', 'Заменить последний коммит с новым сообщением.'],
  ['git stash', 'Временно отложить незакоммиченные правки.'],
  ['git stash pop', 'Вернуть последние отложенные изменения.'],
  ['git merge <ветка>', 'Влить другую ветку в текущую.'],
  ['git merge --no-ff <ветка>', 'Создать коммит слияния даже при возможности fast-forward.'],
  ['git cherry-pick <ID>', 'Применить изменения из выбранного коммита.'],
  ['git revert <ID>', 'Создать коммит с обратными изменениями.'],
  [RESET, 'Сдвинуть текущую ветку на один коммит назад. В реальном Git можно потерять незакоммиченные правки.'],
  [SOFT_RESET, 'Сдвинуть ветку назад и оставить правки подготовленными к коммиту.'],
  ['git rebase <ветка>', 'Повторить коммиты текущей ветки поверх указанной.'],
  ['git reflog', 'Показать недавние положения HEAD.'],
]

export function completions(draft: string, repo: Repository): string[] {
  const prefix = draft.trimStart().replace(/\s+/g, ' ')
  const names = Object.keys(repo.branches)
  const ids = Object.keys(repo.commits)
  const args: Record<string, string[]> = {
    'git switch ': [...names, '-c '],
    'git merge ': [...names, '--no-ff '],
    'git merge --no-ff ': names,
    'git branch -d ': names,
    'git rebase ': names,
    'git add ': repo.working,
    'git restore --staged ': repo.staged,
    'git cherry-pick ': ids,
    'git revert ': ids,
    'git commit ': ['-m ', '--amend -m '],
    'git reset ': [RESET.slice(10), SOFT_RESET.slice(10)],
    'git stash ': ['pop'],
  }
  const start = prefix.match(/^git branch [^-\s]\S* /)?.[0]
  if (start) args[start] = ids
  const key = Object.keys(args).reverse().find(k => prefix.startsWith(k))
  if (key) return args[key].map(arg => key + arg).filter(line => line.toLowerCase().startsWith(prefix.toLowerCase()))
  if (!prefix.startsWith('git ')) return ['git ', 'clear'].filter(option => option.startsWith(prefix))
  const options = ['git status', 'git branch', 'git log --oneline', 'git switch ', 'git add ', 'git restore --staged ',
    'git commit ', 'git stash', 'git merge ', 'git cherry-pick ', 'git revert ', 'git reset ', 'git rebase ', 'git reflog']
  if (prefix.startsWith('git branch ')) return ['git branch -d '].filter(option => option.startsWith(prefix))
  return options.filter(option => option.startsWith(prefix))
}
