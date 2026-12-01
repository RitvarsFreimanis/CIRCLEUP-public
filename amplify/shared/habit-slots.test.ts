import { describe, expect, it } from 'vitest'
import {
  reconcileHabitChallenge,
  syncHabitChallengeSlots,
  confirmHabitSlotReports,
  assertHabitSlotReportsAnswered,
  resolveHabitSlotFinalReview,
} from './habit-slots'
import {
  autoEligible,
  planHabitSlots,
  slotCheckInIds,
} from './habit-slot-policy'
import { saveCheckInReport } from './save-habit-report'

class Db {
  rows = new Map<string, any>()
  beforeWrite?: () => void
  key(table: string, key: any) {
    return table + JSON.stringify(Object.entries(key).sort())
  }
  put(table: string, key: any, item: any) {
    this.rows.set(this.key(table, key), structuredClone({ ...key, ...item }))
  }
  get(table: string, key: any) {
    return this.rows.get(this.key(table, key))
  }
  conflict() {
    throw Object.assign(new Error('Conflict'), {
      name: 'TransactionCanceledException',
    })
  }
  async send(command: any): Promise<any> {
    const i = command.input
    if (command.constructor.name === 'GetCommand')
      return { Item: structuredClone(this.get(i.TableName, i.Key)) }
    if (['ScanCommand', 'QueryCommand'].includes(command.constructor.name)) {
      expect(i.ConsistentRead).toBe(true)
      const v = i.ExpressionAttributeValues
      return {
        Items: [...this.rows.entries()]
          .filter(([key]) => key.startsWith(i.TableName))
          .map(([, row]) => structuredClone(row))
          .filter(
            (row) =>
              row.userId === v[':user'] &&
              (!v[':value'] ||
                row[i.ExpressionAttributeNames['#field']] === v[':value']) &&
              (!v[':event'] || row.checkInId === v[':event']) &&
              (!v[':habit'] || row.habitId === v[':habit']),
          ),
      }
    }
    const before = this.beforeWrite
    this.beforeWrite = undefined
    before?.()
    for (const operation of i.TransactItems) {
      const op = operation.Update || operation.ConditionCheck
      if (!op) throw new Error('Unexpected operation')
      const row = this.get(op.TableName, op.Key)
      if (!row) this.conflict()
      for (const [alias, field] of Object.entries(
        op.ExpressionAttributeNames,
      ) as [string, string][]) {
        if (!alias.startsWith('#w')) continue
        const key = ':' + alias.slice(1)
        if (Object.hasOwn(op.ExpressionAttributeValues, key)) {
          if (
            JSON.stringify(row[field]) !==
            JSON.stringify(op.ExpressionAttributeValues[key])
          )
            this.conflict()
        } else if (row[field] !== undefined) this.conflict()
      }
    }
    for (const { Update: op } of i.TransactItems) {
      if (!op) continue
      const row = { ...this.get(op.TableName, op.Key) }
      for (const [alias, field] of Object.entries(
        op.ExpressionAttributeNames,
      ) as [string, string][])
        if (alias.startsWith('#s'))
          row[field] = op.ExpressionAttributeValues[':' + alias.slice(1)]
      this.put(op.TableName, op.Key, row)
    }
    return {}
  }
}
const tables = {
  events: 'events',
  links: 'links',
  progress: 'progress',
  tasks: 'tasks',
  personalTasks: 'personal',
  profile: 'profile',
}
const key = (id: string) => ({ userId: 'user', challengeId: id })
const taskKey = (id: string) => ({
  userId: 'user',
  'taskCode#taskCountry#challengeId': `guide#gb#${id}`,
})
const models: any = {
  Challenge: {
    get: async ({ id }: any) => ({
      data: { id, country: 'gb', title: `Challenge ${id}` },
    }),
  },
  ChallengeHabit: {
    get: async ({ challengeId }: any) => ({
      data: { requiredCompletions: challengeId === 'a' ? 3 : 2 },
    }),
  },
  Habit: { get: async () => ({ data: { title: 'Share leftovers' } }) },
  ContentTask: {
    get: async ({ code }: any) => ({ data: { tutorial: code === 'guide' } }),
  },
  ChallengeNode: {
    list: async () => ({
      data: ['a', 'b'].map((id) => ({
        id: `node-${id}`,
        challengeId: id,
        type: 'task',
        contentCode: 'guide',
      })),
    }),
  },
}
function setup() {
  const db = new Db()
  for (const id of ['a', 'b']) {
    db.put('progress', key(id), {
      selectedHabitId: 'habit',
      habitSelectedAt: '2026-11-20T10:00:00Z',
      active: true,
      currentNodeId: `node-${id}`,
      updatedAt: 'initial',
    })
    db.put('tasks', taskKey(id), {
      taskCode: 'guide',
      taskCountry: 'gb',
      challengeId: id,
      completed: false,
      updatedAt: 'initial',
    })
  }
  db.put('profile', { id: 'user' }, { totalCo2Avoided: 20, co2AvoidedFood: 20 })
  return db
}
function event(
  db: Db,
  id: string,
  time: string,
  status = 'UNREPORTED',
  extra: any = {},
) {
  db.put(
    'events',
    { id },
    {
      userId: 'user',
      habitId: 'habit',
      occurredAt: time,
      challengeIds: ['a', 'b'],
      savingsStatus: status,
      savingsVersion: 0,
      savingsEntries: [],
      updatedAt: 'initial',
      ...extra,
    },
  )
}
const sync = (db: Db, id = 'a', manual?: any) =>
  reconcileHabitChallenge(models, 'user', id, tables, db as any, manual)
const products = (co2: number) => [
  {
    id: 'bread',
    category: 'Bread',
    waste_type: 'Bread',
    domain: 'Food',
    options: {},
    amount: 1,
    co2,
  },
]
const save = (db: Db, id: string, status = 'REPORTED', co2 = 3) =>
  saveCheckInReport(db as any, {
    userId: 'user',
    checkInId: id,
    domain: 'Food',
    status,
    entries: status === 'NONE' ? [] : products(co2),
    expectedVersion: db.get('events', { id }).savingsVersion || 0,
    tables,
  })

describe('challenge habit occurrence slots', () => {
  it('uses relationship-time evidence, chronological newest first, unique events and the configured number of slots', () => {
    const state = {
      userId: 'user',
      challengeId: 'a',
      selectedHabitId: 'habit',
      active: true,
    }
    const row = (id: string, date: string, ids: string[]) => ({
      id,
      userId: 'user',
      habitId: 'habit',
      occurredAt: date,
      challengeIds: ids,
    })
    const old = row('old', '2026-11-19T10:00:00Z', []),
      a = row('a', '2026-11-21T10:00:00Z', ['a']),
      b = row('b', '2026-11-22T12:00:00+02:00', ['a'])
    expect(
      planHabitSlots(
        state,
        [old, a, b, b, { ...b, id: 'foreign', userId: 'other' }],
        3,
      ).map((slot) => slot.checkInId),
    ).toEqual(['b', 'a', null])
    expect(autoEligible(old, state)).toBe(false)
  })
  it('automatically counts a new occurrence in every linked active challenge without changing CO2 or needing an LCA answer', async () => {
    const db = setup()
    event(db, 'one', '2026-11-21T10:00:00Z')
    db.put('progress', key('inactive'), {
      selectedHabitId: 'habit',
      active: false,
      lcaFinalizedAt: '2026-11-20T10:00:00Z',
    })
    const contexts = await syncHabitChallengeSlots(
      models,
      'user',
      'habit',
      tables,
      db as any,
    )
    expect(contexts.map((c) => c.challengeId).sort()).toEqual(['a', 'b'])
    expect(
      contexts.every(
        (c) => c.completed === 1 && c.slots[0].report?.status === 'UNREPORTED',
      ),
    ).toBe(true)
    expect(db.get('tasks', taskKey('a')).completed).toBe(false)
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(20)
  })
  it('fills only the required slots from the newest eligible occurrences and remains idempotent', async () => {
    const db = setup()
    for (let n = 1; n <= 5; n++)
      event(db, String(n), `2026-11-${20 + n}T10:00:00Z`)
    event(db, 'before', '2026-11-19T10:00:00Z')
    const context = await sync(db)
    expect(context.slots.map((s) => s.checkInId)).toEqual(['5', '4', '3'])
    expect(context.completed).toBe(3)
    expect(db.get('tasks', taskKey('a')).completed).toBe(true)
    expect(db.get('progress', key('a')).deferredLcaRequests).toHaveLength(1)
    const again = await sync(db)
    expect(again.version).toBe(context.version)
    expect(again.changed).toBe(false)
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(20)
  })
  it('counts check-ins before the tutorial appears, then completes only the reached tutorial when its progress row exists', async () => {
    const db = setup()
    db.rows.delete(db.key('tasks', taskKey('a')))
    for (let n = 1; n <= 3; n++)
      event(db, String(n), `2026-11-${20 + n}T10:00:00Z`, 'NONE')
    expect((await sync(db)).completed).toBe(3)
    expect(db.get('tasks', taskKey('a'))).toBeUndefined()
    db.put('tasks', taskKey('a'), {
      taskCode: 'guide',
      taskCountry: 'gb',
      challengeId: 'a',
      completed: false,
    })
    await sync(db)
    expect(db.get('tasks', taskKey('a')).completed).toBe(true)
    expect(db.get('progress', key('a')).lcaShownForNodes).toContain(
      'task:node-a',
    )
  })
  it('lets users add pre-link occurrences manually and preserves their choices when newer check-ins arrive', async () => {
    const db = setup()
    event(db, 'old', '2026-11-19T10:00:00Z', 'NONE')
    event(db, 'new', '2026-11-21T10:00:00Z')
    const first = await sync(db)
    const chosen = await sync(db, 'a', {
      slotIndex: 1,
      checkInId: 'old',
      expectedVersion: first.version,
      expectedReportVersion: 0,
    })
    expect(chosen.slots[1]).toMatchObject({ checkInId: 'old', manual: true })
    event(db, 'newest', '2026-11-25T10:00:00Z')
    const latest = await sync(db)
    expect(latest.slots.map((s) => s.checkInId)).toEqual([
      'newest',
      'old',
      'new',
    ])
    await expect(
      sync(db, 'a', {
        slotIndex: 2,
        checkInId: 'old',
        expectedVersion: latest.version,
      }),
    ).rejects.toThrow('another slot')
  })
  it('supports opt-out, does not silently re-add excluded events, and can explicitly re-include them', async () => {
    const db = setup()
    event(db, 'one', '2026-11-21T10:00:00Z')
    event(db, 'two', '2026-11-22T10:00:00Z')
    const initial = await sync(db, 'b')
    const removed = await sync(db, 'b', {
      slotIndex: 0,
      checkInId: null,
      expectedVersion: initial.version,
    })
    expect(removed.completed).toBe(1)
    expect(slotCheckInIds(db.get('progress', key('b')))).not.toContain('two')
    expect(db.get('tasks', taskKey('b')).completed).toBe(false)
    expect((await sync(db, 'b')).completed).toBe(1)
    const restored = await sync(db, 'b', {
      slotIndex: 1,
      checkInId: 'two',
      expectedVersion: removed.version,
      expectedReportVersion: 0,
    })
    expect(restored.completed).toBe(2)
    expect(db.get('progress', key('b')).habitExcludedCheckInIds).not.toContain(
      'two',
    )
  })
  it('shares LCA across challenge slots, resolves only answered task reminders, and updates global totals by the source delta once', async () => {
    const db = setup()
    event(db, 'one', '2026-11-21T10:00:00Z')
    event(db, 'two', '2026-11-22T10:00:00Z')
    event(db, 'three', '2026-11-23T10:00:00Z')
    await syncHabitChallengeSlots(models, 'user', 'habit', tables, db as any)
    await save(db, 'three')
    await save(db, 'two', 'NONE')
    await syncHabitChallengeSlots(models, 'user', 'habit', tables, db as any)
    expect(db.get('progress', key('b')).deferredLcaRequests).toEqual([])
    expect(db.get('progress', key('a')).deferredLcaRequests).toHaveLength(1)
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(23)
    await save(db, 'three', 'REPORTED', 5)
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(25)
    expect(db.get('progress', key('a')).lcaResponses).toBeUndefined()
    expect(db.get('progress', key('b')).lcaResponses).toBeUndefined()
  })
  it('rejects stale choices, foreign events and concurrent slot replacement without partial writes', async () => {
    const db = setup()
    event(db, 'one', '2026-11-21T10:00:00Z')
    event(db, 'foreign', '2026-11-22T10:00:00Z', 'NONE', { userId: 'other' })
    const initial = await sync(db)
    await expect(
      sync(db, 'a', {
        slotIndex: 1,
        checkInId: 'foreign',
        expectedVersion: initial.version,
      }),
    ).rejects.toThrow('not found')
    await expect(
      sync(db, 'a', { slotIndex: 1, checkInId: null, expectedVersion: 0 }),
    ).rejects.toThrow('changed')
    db.beforeWrite = () => {
      db.get('progress', key('a')).habitSlotsVersion++
    }
    await expect(
      sync(db, 'a', {
        slotIndex: 0,
        checkInId: null,
        expectedVersion: initial.version,
      }),
    ).rejects.toThrow('changed')
    expect(slotCheckInIds(db.get('progress', key('a')))).toEqual(['one'])
  })
  it('freezes finalized slots and locks only their canonical reports, including manually linked old check-ins', async () => {
    const db = setup()
    event(db, 'old', '2026-11-19T10:00:00Z', 'NONE', { challengeIds: [] })
    event(db, 'one', '2026-11-21T10:00:00Z')
    const initial = await sync(db)
    await sync(db, 'a', {
      slotIndex: 1,
      checkInId: 'old',
      expectedVersion: initial.version,
    })
    db.get('progress', key('a')).lcaFinalizedAt = '2026-11-26T12:00:00Z'
    event(db, 'later', '2026-11-26T13:00:00Z')
    const frozen = await sync(db)
    expect(frozen.slots.map((s) => s.checkInId)).toEqual(['one', 'old', null])
    await expect(
      sync(db, 'a', {
        slotIndex: 0,
        checkInId: null,
        expectedVersion: frozen.version,
      }),
    ).rejects.toThrow('locked')
    await expect(save(db, 'old')).rejects.toThrow('locked')
    await expect(save(db, 'later')).resolves.toMatchObject({ id: 'later' })
  })
  it('retains the final-review step even when all habit reports are answered', async () => {
    const db = setup()
    event(db, 'one', '2026-11-21T10:00:00Z', 'NONE')
    event(db, 'two', '2026-11-22T10:00:00Z')
    await sync(db, 'b')
    const state = db.get('progress', key('b'))
    state.active = false
    state.deferredLcaRequests = [
      {
        id: 'task:node-b',
        nodeId: 'node-b',
        context: 'completion',
        createdAt: 'now',
      },
    ]
    await expect(
      confirmHabitSlotReports(
        models,
        'user',
        'b',
        'task:node-b',
        'one',
        tables,
        db as any,
        0,
      ),
    ).rejects.toThrow('each included occurrence')
    await save(db, 'two', 'NONE')
    await sync(db, 'b')
    expect(db.get('progress', key('b')).lcaFinalizedAt).toBeUndefined()
    await confirmHabitSlotReports(
      models,
      'user',
      'b',
      'task:node-b',
      'one',
      tables,
      db as any,
      0,
    )
    expect(db.get('progress', key('b')).lcaFinalizedAt).toBeTruthy()
  })
})

it('does not infer an automatic relationship merely from a timestamp when the check-in snapshot says otherwise', () => {
  const state = {
    userId: 'user',
    challengeId: 'a',
    selectedHabitId: 'habit',
    habitSelectedAt: '2026-11-20T10:00:00Z',
  }
  expect(
    autoEligible(
      {
        userId: 'user',
        habitId: 'habit',
        occurredAt: '2026-11-21T10:00:00Z',
        challengeIds: [],
      },
      state,
    ),
  ).toBe(false)
})
it('automatically completes a single-occurrence habit without another manual confirmation', async () => {
  const db = setup()
  event(db, 'one', '2026-11-21T10:00:00Z', 'NONE')
  const single = {
    ...models,
    ChallengeHabit: { get: async () => ({ data: { requiredCompletions: 1 } }) },
  }
  const context = await reconcileHabitChallenge(
    single,
    'user',
    'a',
    tables,
    db as any,
  )
  expect(context.completed).toBe(1)
  expect(db.get('tasks', taskKey('a')).completed).toBe(true)
  expect(db.get('progress', key('a')).deferredLcaRequests).toEqual([])
  expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(20)
})
it('does not let an unrelated finalized legacy challenge lock an earlier standalone occurrence', async () => {
  const db = setup()
  event(db, 'standalone', '2026-11-19T10:00:00Z', 'UNREPORTED', {
    challengeIds: [],
  })
  db.get('progress', key('a')).lcaFinalizedAt = '2026-11-20T10:00:00Z'
  await expect(save(db, 'standalone')).resolves.toMatchObject({
    id: 'standalone',
  })
})
it('serializes report editing against finalization of its current slot references', async () => {
  const db = setup()
  event(db, 'one', '2026-11-21T10:00:00Z')
  await sync(db)
  db.beforeWrite = () => {
    db.get('progress', key('a')).lcaFinalizedAt = '2026-11-26T12:00:00Z'
  }
  await expect(save(db, 'one')).rejects.toThrow('locked')
  expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(20)
  expect(db.get('events', { id: 'one' }).savingsStatus).toBe('UNREPORTED')
})
it('updates automatic slots to the newest eligible occurrences without deleting earlier reports', async () => {
  const db = setup()
  for (let n = 1; n <= 4; n++)
    event(db, String(n), `2026-11-${20 + n}T10:00:00Z`, 'NONE')
  await sync(db)
  event(db, 'latest', '2026-11-26T10:00:00Z')
  const context = await sync(db)
  expect(context.slots.map((slot) => slot.checkInId)).toEqual([
    'latest',
    '4',
    '3',
  ])
  expect(db.get('events', { id: '2' })).toBeTruthy()
  expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(20)
})

it('keeps a generic final review open while a counted occurrence has no LCA answer', async () => {
  const db = setup()
  event(db, 'one', '2026-11-21T10:00:00Z')
  event(db, 'two', '2026-11-22T10:00:00Z', 'NONE')
  await sync(db, 'b')
  const state = db.get('progress', key('b'))
  state.deferredLcaRequests = [
    {
      id: 'completion:b',
      nodeId: 'node-b',
      context: 'completion',
      createdAt: 'now',
    },
  ]
  await expect(
    assertHabitSlotReportsAnswered(state, tables, db as any),
  ).rejects.toThrow('habit_lca_pending')
  await expect(
    resolveHabitSlotFinalReview('user', 'b', 'completion:b', tables, db as any),
  ).rejects.toThrow('habit_lca_pending')
  expect(db.get('progress', key('b')).lcaFinalizedAt).toBeUndefined()
  await save(db, 'one', 'NONE')
  await resolveHabitSlotFinalReview(
    'user',
    'b',
    'completion:b',
    tables,
    db as any,
  )
  expect(db.get('progress', key('b')).lcaFinalizedAt).toBeTruthy()
})

it('does not finalize after an included occurrence is removed before the final review', async () => {
  const db = setup()
  event(db, 'one', '2026-11-21T10:00:00Z', 'NONE')
  await sync(db, 'b')
  const state = db.get('progress', key('b'))
  state.deferredLcaRequests = [
    {
      id: 'completion:b',
      nodeId: 'node-b',
      context: 'completion',
      createdAt: 'now',
    },
  ]
  await expect(
    resolveHabitSlotFinalReview('user', 'b', 'completion:b', tables, db as any),
  ).rejects.toThrow('habit_occurrences_pending')
  expect(db.get('progress', key('b')).lcaFinalizedAt).toBeUndefined()
})

it('carries earlier explicit selections forward in newest-first order when initializing shared slots', () => {
  const state = {
    userId: 'user',
    challengeId: 'a',
    selectedHabitId: 'habit',
    active: true,
  }
  const events = [
    {
      id: 'old',
      userId: 'user',
      habitId: 'habit',
      occurredAt: '2026-11-21T10:00:00Z',
    },
    {
      id: 'new',
      userId: 'user',
      habitId: 'habit',
      occurredAt: '2026-11-22T10:00:00Z',
    },
  ]
  const links = ['old', 'new'].map((checkInId) => ({
    userId: 'user',
    challengeId: 'a',
    checkInId,
    confirmedByUser: true,
  }))
  expect(planHabitSlots(state, events, 1, links)).toEqual([
    { index: 0, checkInId: 'new', manual: true },
  ])
})

it('uses the challenge requirement of three even when the generic habit target is thirty', async () => {
  const db = setup()
  for (let n = 1; n <= 3; n++)
    event(db, String(n), `2026-11-${20 + n}T10:00:00Z`, 'NONE')
  const withGenericTarget = {
    ...models,
    Habit: {
      get: async () => ({
        data: { title: 'Share leftovers', timesToCheckIn: 30 },
      }),
    },
  }
  const context = await reconcileHabitChallenge(
    withGenericTarget,
    'user',
    'a',
    tables,
    db as any,
  )
  expect(context.required).toBe(3)
  expect(context.slots).toHaveLength(3)
  expect(context.completed).toBe(3)
  expect(db.get('tasks', taskKey('a')).completed).toBe(true)
})
