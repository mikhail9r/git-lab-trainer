import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BASE_ID, FEATURE, LOGIN_ID, RESET, initial, progress, run, undo } from '../src/git.ts'

const switched = run(initial, 'git switch feature/login').session
const picked = run(switched, 'git cherry-pick ' + LOGIN_ID).session
const back = run(picked, 'git switch main').session
const finished = run(back, RESET, true).session

test('switch меняет HEAD и сохраняет оба указателя', () => {
  assert.equal(switched.repo.active, FEATURE)
  assert.deepEqual(switched.repo.branches, { main: LOGIN_ID, [FEATURE]: BASE_ID })
})

test('cherry-pick копирует изменение с новым ID поверх текущего коммита', () => {
  const { commits, branches } = picked.repo
  const copy = commits[branches[FEATURE]]
  assert.notEqual(copy.id, LOGIN_ID)
  assert.deepEqual(copy, { ...initial.repo.commits[LOGIN_ID], id: copy.id, parent: BASE_ID })
  assert.equal(branches.main, LOGIN_ID)
  assert.ok(commits[LOGIN_ID])
})

test('reset ждёт подтверждения и сдвигает только текущую ветку', () => {
  const warning = run(back, RESET)
  assert.equal(warning.kind, 'confirm')
  assert.equal(warning.session, back)
  assert.deepEqual(finished.repo.branches, { ...back.repo.branches, main: BASE_ID })
  assert.deepEqual(run(picked, RESET, true).session.repo.branches, switched.repo.branches)
  assert.equal(run(switched, RESET, true).kind, 'error')
})

test('отмена восстанавливает коммиты, ветки и HEAD, пропуская чтение истории', () => {
  assert.deepEqual(undo(finished), back)
  assert.deepEqual(undo(back), picked)
  assert.deepEqual(undo(run(picked, 'git log --oneline').session), switched)
  assert.deepEqual(undo(switched), initial)
  assert.equal(undo(initial), initial)
})

test('нужны оба условия, порядок команд и конечный HEAD не важны', () => {
  for (const step of [initial, switched, picked, back]) {
    assert.equal(progress(step.repo).complete, false)
  }
  assert.equal(progress(finished.repo).complete, true)
  const resetFirst = run(initial, RESET, true).session
  assert.equal(progress(resetFirst.repo).complete, false)
  const onFeature = run(resetFirst, 'git switch feature/login').session
  const alternative = run(onFeature, 'git cherry-pick ' + LOGIN_ID.slice(0, 5))
  assert.equal(progress(alternative.session.repo).complete, true)
})

test('ошибки и повторное применение не меняют состояние и список снимков', () => {
  for (const command of ['git push', 'git switch bug', 'git cherry-pick fff1234',
    'git cherry-pick ' + LOGIN_ID, 'git status && ls', 'git reset --hard']) {
    const response = run(initial, command)
    assert.equal(response.kind, 'error')
    assert.equal(response.session, initial)
  }
})
