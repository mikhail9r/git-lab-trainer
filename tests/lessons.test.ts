import assert from 'node:assert/strict'
import { test } from 'node:test'
import { run, undo, type Session } from '../src/git.ts'
import { lessons, solved } from '../src/lessons.ts'

for (const lesson of lessons) {
  test(lesson.title, () => {
    let session: Session = { repo: lesson.start, snapshots: [] }
    assert.equal(solved(lesson, session.repo), false)
    for (const [index, [, command]] of lesson.hints.entries()) {
      let result = run(session, command)
      if (result.kind === 'confirm') result = run(session, command, true)
      assert.equal(result.kind, 'ok', command + ' ' + result.output)
      if (session !== result.session) assert.deepEqual(undo(result.session), session)
      session = result.session
      assert.equal(solved(lesson, session.repo), index === lesson.hints.length - 1, command)
    }
  })
}
