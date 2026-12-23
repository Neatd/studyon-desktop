import { describe, expect, it } from 'vitest'
import { backupName, insertStatements, isLocalSetting, validateBackup } from './backupFormat'

describe('backup format', () => {
  it('여러 행을 묶어서 넣고, 백업에 없는 칸은 뺀다', () => {
    const st = insertStatements('tasks', ['id', 'title', 'memo'], [{ id: 1, title: 'a' }, { id: 2, title: 'b' }, { id: 3, title: 'c' }], 2)
    expect(st).toHaveLength(2)
    expect(st[0]).toEqual({ sql: 'INSERT INTO tasks (id, title) VALUES ($1, $2), ($3, $4)', params: [1, 'a', 2, 'b'] })
    expect(st[1].params).toEqual([3, 'c'])
    expect(insertStatements('tasks', ['id'], [])).toEqual([])
  })
  it('형식 확인', () => {
    expect(() => validateBackup({ app: 'X' })).toThrow('StudyOn')
    expect(() => validateBackup({ app: 'StudyOn', format: 2, tables: {} })).toThrow('형식')
    expect(() => validateBackup({ app: 'StudyOn', format: 1, tables: { tasks: 'x' } })).toThrow('손상')
    expect(validateBackup({ app: 'StudyOn', format: 1, created_at: '', app_version: '', tables: { tasks: [] } }).format).toBe(1)
  })
  it('파일 이름과 옮기지 않는 설정', () => {
    expect(backupName('auto', new Date(2026, 11, 23, 13, 5, 9))).toBe('studyon-auto-20261223-130509.json')
    expect(isLocalSetting('llm.model')).toBe(true)
    expect(isLocalSetting('posture.model')).toBe(false)
  })
})
