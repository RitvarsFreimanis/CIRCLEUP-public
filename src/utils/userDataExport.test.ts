import { expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { buildHabitExport } from '../../amplify/shared/habit-export'
import {
  buildBatchWorkbook,
  buildSingleUserRows,
  buildBatchRowsForUserData,
  rowsToCsv,
} from './userDataExport'
import type { UserData } from './userDataExport'

function fixture(): UserData {
  const responses = JSON.stringify([
    {
      id: 'task-product',
      sourceRequestId: 'task:normal',
      waste_type: 'Tomato',
      amount: 3,
      co2: 2.4,
    },
  ])
  const challenges = ['a', 'b'].map((challengeId) => ({
    userId: 'u',
    challengeId,
    challengeTitle: `Challenge ${challengeId}`,
    selectedHabitId: 'habit',
    lcaResponses: responses,
    habitSlots: [
      { index: 0, checkInId: 'check-in', manual: false },
      { index: 1, checkInId: null, manual: false },
    ],
  }))
  const behaviour = buildHabitExport(
    'u',
    challenges,
    [
      {
        id: 'check-in',
        userId: 'u',
        habitId: 'habit',
        occurredAt: '2026-11-25T10:00:00Z',
        savingsStatus: 'REPORTED',
        savingsEntries: [
          {
            id: 'product',
            domain: 'Food',
            waste_type: 'Bread, "saved"\nRupjmaize',
            amount: 2,
            co2: 1.2,
          },
        ],
      },
    ],
    [],
    { habit: 'Share leftovers' },
    new Map([
      ['a', 2],
      ['b', 2],
    ]),
  )
  return {
    userProfile: { projectId: 'P1', country: 'lv' },
    household: null,
    group: null,
    taskProgress: [{ taskCode: 'normal', completed: true }],
    personalTasks: [],
    personalTaskProgress: [],
    habitProgress: [{ habitId: 'habit', totalCompletions: 5 }],
    notes: [],
    stories: [],
    sentInvites: [],
    receivedInvites: [],
    badges: [],
    ...behaviour,
  }
}
it('round-trips an actual XLSX with existing task LCA unchanged and separate challenge context, check-ins and unique product rows', () => {
  const data = fixture()
  const w = buildBatchWorkbook([
    { success: true, projectId: 'P1', data },
    { success: false, projectId: 'P2', error: 'Not found' },
  ])
  const roundtrip = XLSX.read(
    XLSX.write(w, { bookType: 'xlsx', type: 'buffer' }),
    { type: 'buffer' },
  )
  const rows = (name: string) =>
    XLSX.utils.sheet_to_json<any>(roundtrip.Sheets[name])
  expect(rows('Challenges')[0].lcaResponses).toBe(
    data.challengeData[0].lcaResponses,
  )
  expect(rows('Challenges')[0].habitCompletedOccurrences).toBe(1)
  expect(rows('Challenge Behaviour')).toHaveLength(4)
  expect(rows('Challenge Behaviour').filter((r) => r.included)).toHaveLength(2)
  expect(rows('Challenge Behaviour').every((r) => r.isContextCopy)).toBe(true)
  expect(rows('Habit Check-ins')).toHaveLength(1)
  expect(rows('Habit LCA Entries')).toHaveLength(1)
  expect(rows('Habit LCA Entries')[0]).toMatchObject({
    checkInId: 'check-in',
    waste_type: 'Bread, "saved"\nRupjmaize',
    co2: 1.2,
    isContextCopy: false,
  })
  expect(rows('Errors')).toEqual([{ projectId: 'P2', error: 'Not found' }])
  expect(roundtrip.SheetNames).toContain('Export Guide')
})
it('includes the same new details and original task LCA in single and batch CSV, preserving commas, quotes and newlines', () => {
  const data = fixture()
  const rows = buildSingleUserRows(data)
  expect(rows).toContainEqual([
    'Challenge 1',
    'lcaResponses',
    data.challengeData[0].lcaResponses,
  ])
  expect(rows).toContainEqual(['HABIT CHECK-INS'])
  expect(rows).toContainEqual(['CHALLENGE BEHAVIOUR'])
  expect(rows).toContainEqual(['HABIT LCA ENTRIES'])
  const w = XLSX.read(rowsToCsv(rows), { type: 'string', raw: true })
  const decoded = XLSX.utils.sheet_to_json<string[]>(
    w.Sheets[w.SheetNames[0]],
    { header: 1 },
  )
  expect(decoded).toContainEqual([
    'Habit LCA Entry 1',
    'waste_type',
    'Bread, "saved"\nRupjmaize',
  ])
  const batch = buildBatchRowsForUserData(data, 'P1')
  expect(batch).toContainEqual([
    'P1',
    'SUCCESS',
    'Habit LCA Entry 1',
    'co2',
    '1.2',
  ])
  expect(batch).toContainEqual([
    'P1',
    'SUCCESS',
    'Challenge 1',
    'lcaResponses',
    data.challengeData[0].lcaResponses,
  ])
})
it('still exports old-format participants and participants without habit data, with headers for the new empty sheets', () => {
  const data = fixture()
  delete data.habitCheckIns
  delete data.habitLcaEntries
  delete data.challengeHabitOccurrences
  const w = buildBatchWorkbook([{ projectId: 'P1', success: true, data }])
  expect(w.SheetNames).toContain('Habit Check-ins')
  expect(XLSX.utils.sheet_to_json(w.Sheets['Habit Check-ins'])).toEqual([])
  expect(buildSingleUserRows(data)).toContainEqual([
    'Challenge 1',
    'lcaResponses',
    data.challengeData[0].lcaResponses,
  ])
  const errorsOnly = buildBatchWorkbook([
    { projectId: 'P2', success: false, error: 'Unavailable' },
  ])
  expect(XLSX.utils.sheet_to_json(errorsOnly.Sheets.Errors)).toEqual([
    { projectId: 'P2', error: 'Unavailable' },
  ])
})
