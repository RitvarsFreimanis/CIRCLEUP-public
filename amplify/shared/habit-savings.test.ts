import { selectTutorialCheckIn } from './select-tutorial-check-in'
import { mergeChallengeSavings } from './challenge-savings'
import { habitChallengeIds } from '../functions/check-in-habit/challenge-links'
import { describe, it, expect } from 'vitest'
import {
  calculateSavings,
  calculateMultiDomainSavings,
} from './lca-calculation'
import { commitImpact } from './impact-store'
import {
  confirmHabitSavings as confirmExistingHabitSavings,
  checkInSummaries,
  previousCheckIn,
  linkId,
  tutorialCheckIn,
  syncHabitTutorials,
} from './habit-savings'
import { saveCheckInReport } from './save-habit-report'

// A transactional in-memory adapter exercises our conditions and retry paths.
// It is deliberately independent of the source's arithmetic and linking rules.
class Database {
  rows = new Map<string, any>()
  beforeWrite?: () => void
  fail = false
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
  putKey(item: any) {
    if (item.id) return { id: item.id }
    if (item.personalTaskId)
      return { userId: item.userId, personalTaskId: item.personalTaskId }
    return {
      userId: item.userId,
      'taskCode#taskCountry#challengeId':
        item['taskCode#taskCountry#challengeId'],
    }
  }
  check(operation: any) {
    const row = this.get(operation.TableName, operation.Key)
    if (!row) this.conflict()
    const names = operation.ExpressionAttributeNames
    const values = operation.ExpressionAttributeValues
    for (const [alias, field] of Object.entries(names) as [string, string][]) {
      if (!alias.startsWith('#w')) continue
      const valueAlias = ':' + alias.slice(1)
      if (Object.hasOwn(values, valueAlias)) {
        if (JSON.stringify(row[field]) !== JSON.stringify(values[valueAlias]))
          this.conflict()
      } else if (row[field] !== undefined) this.conflict()
    }
  }
  async send(command: any) {
    const input = command.input
    if (command.constructor.name === 'GetCommand') {
      expect(input.ConsistentRead).toBe(true)
      return { Item: structuredClone(this.get(input.TableName, input.Key)) }
    }
    if (command.constructor.name === 'ScanCommand') {
      expect(input.ConsistentRead).toBe(true)
      return {
        Items: [...this.rows.entries()]
          .filter(([key]) => key.startsWith(input.TableName))
          .map(([, row]) => row)
          .filter(
            (row) =>
              row.userId === input.ExpressionAttributeValues[':user'] &&
              (!(':habit' in input.ExpressionAttributeValues) ||
                row.habitId === input.ExpressionAttributeValues[':habit']) &&
              (!(':event' in input.ExpressionAttributeValues) ||
                row.checkInId === input.ExpressionAttributeValues[':event']),
          ),
      }
    }
    if (command.constructor.name === 'QueryCommand') {
      expect(input.ConsistentRead).toBe(true)
      return {
        Items: [...this.rows.entries()]
          .filter(([key]) => key.startsWith(input.TableName))
          .map(([, row]) => row)
          .filter(
            (row) =>
              row.userId === input.ExpressionAttributeValues[':user'] &&
              row.selectedHabitId === input.ExpressionAttributeValues[':habit'],
          ),
      }
    }
    if (this.fail) throw new Error('Storage unavailable')
    const before = this.beforeWrite
    this.beforeWrite = undefined
    before?.()
    for (const operation of input.TransactItems) {
      if (operation.Update || operation.ConditionCheck)
        this.check(operation.Update || operation.ConditionCheck)
      if (operation.Put) {
        const op = operation.Put
        const existing = this.get(op.TableName, this.putKey(op.Item))
        if (
          op.ConditionExpression?.startsWith('attribute_not_exists') &&
          existing
        )
          this.conflict()
        if (
          op.ConditionExpression?.includes(':old') &&
          (!existing ||
            existing.checkInId !== op.ExpressionAttributeValues[':old'] ||
            existing.updatedAt !== op.ExpressionAttributeValues[':updated'])
        )
          this.conflict()
      }
    }
    for (const operation of input.TransactItems) {
      if (operation.Put)
        this.put(
          operation.Put.TableName,
          this.putKey(operation.Put.Item),
          operation.Put.Item,
        )
      if (operation.Update) {
        const {
          TableName,
          Key,
          ExpressionAttributeNames: names,
          ExpressionAttributeValues: values,
        } = operation.Update
        const row = { ...this.get(TableName, Key) }
        for (const [alias, field] of Object.entries(names) as [
          string,
          string,
        ][])
          if (alias.startsWith('#s')) row[field] = values[':' + alias.slice(1)]
        this.put(TableName, Key, row)
      }
    }
    return {}
  }
}
const tables = {
  events: 'events',
  links: 'links',
  progress: 'progress',
  profile: 'profile',
  tasks: 'tasks',
  personalTasks: 'personalTasks',
}
const request = (id: string) => ({
  id: `task:${id}`,
  nodeId: id,
  context: 'task',
  createdAt: '2026-11-24T12:00:00Z',
})
const models: any = {
  ChallengeNode: {
    get: async ({ id }: any) => ({
      data: {
        id,
        challengeId: id.replace('node-', ''),
        type: 'task',
        contentCode: 'tutorial',
      },
    }),
  },
  Challenge: {
    get: async ({ id }: any) => ({
      data: { id, category: 'Food', country: 'gb' },
    }),
  },
  ContentTask: { get: async () => ({ data: { tutorial: true } }) },
}
function setup() {
  const db = new Database()
  db.put(
    'events',
    { id: 'check-in' },
    {
      userId: 'user',
      habitId: 'habit',
      occurredAt: '2026-11-24T10:00:00Z',
      challengeIds: ['a', 'b'],
      updatedAt: 'initial',
    },
  )
  db.put('profile', { id: 'user' }, { totalCo2Avoided: 20, co2AvoidedFood: 20 })
  for (const challengeId of ['a', 'b'])
    db.put(
      'progress',
      { userId: 'user', challengeId },
      {
        selectedHabitId: 'habit',
        active: true,
        currentNodeId: 'next-node',
        startedAt: '2026-11-24T09:00:00Z',
        deferredLcaRequests: [request(`node-${challengeId}`)],
      },
    )
  return db
}
const entries = (co2 = 5) => [
  {
    id: 'product',
    category: 'Bread',
    waste_type: 'Bread',
    options: {},
    amount: 1,
    co2,
  },
]
const save = (db: Database, amount = 5, version = 0) =>
  saveCheckInReport(db as any, {
    userId: 'user',
    checkInId: 'check-in',
    domain: 'Food',
    status: 'REPORTED',
    entries: entries(amount),
    expectedVersion: version,
    tables,
  })

const choose = async (
  db: Database,
  challengeId = 'a',
  checkInId = 'check-in',
) =>
  selectTutorialCheckIn(
    models,
    'user',
    {
      challengeId,
      requestId: `task:node-${challengeId}`,
      checkInId,
      expectedVersion: db.get('events', { id: checkInId }).savingsVersion || 0,
      expectedCheckInId: db.get('links', {
        id: linkId('user', challengeId, `task:node-${challengeId}`),
      })?.checkInId,
    },
    tables,
    db as any,
  )
async function confirmHabitSavings(
  modelsArg: any,
  userId: string,
  challengeId: string,
  requestId: string,
  eventId: string,
  tablesArg: any,
  db: Database,
  version?: number,
) {
  if (eventId !== 'check-in')
    return confirmExistingHabitSavings(
      modelsArg,
      userId,
      challengeId,
      requestId,
      eventId,
      tablesArg,
      db as any,
      version,
    )
  const before = db.get('events', { id: eventId }).savingsVersion || 0
  await choose(db, challengeId, eventId)
  return confirmExistingHabitSavings(
    modelsArg,
    userId,
    challengeId,
    requestId,
    eventId,
    tablesArg,
    db as any,
    version !== undefined && version !== before ? version : undefined,
  )
}

describe('shared habit savings', () => {
  it('returns every owned check-in in date order, including the selected event when the list is stale', () => {
    const selected = {
      id: 'latest',
      userId: 'user',
      habitId: 'habit',
      occurredAt: '2026-11-26T08:00:00Z',
      savingsStatus: 'NONE',
      savingsEntries: entries(8),
    }
    const old = {
      ...selected,
      id: 'older',
      occurredAt: '2026-11-25T08:00:00Z',
      savingsStatus: 'REPORTED',
    }
    const result = checkInSummaries(
      [
        old,
        old,
        { ...old, id: 'other-user', userId: 'other' },
        { ...old, id: 'other-habit', habitId: 'other' },
      ],
      selected,
    )
    expect(result).toEqual([
      { id: 'latest', occurredAt: selected.occurredAt, status: 'NONE' },
      { id: 'older', occurredAt: old.occurredAt, status: 'REPORTED' },
    ])
    expect(result.every((row) => !('entries' in row))).toBe(true)
  })
  it('recalculates CO2, handles a zero bio factor and rejects invalid products and quantities', () => {
    const content = {
      products: [{ name: 'Bread', category: 'Bread', co2: 5, co2bio: 0 }],
      categoryOptions: [
        {
          category: 'Bread',
          optionGroups: [],
          options: { grown: [{ name: 'Organic', bio: true }] },
        },
      ],
    }
    const input = entries(999)
    expect(calculateSavings(content, input)[0].co2).toBe(5)
    expect(
      calculateSavings(content, [
        { ...input[0], options: { grown: 'Organic' } },
      ])[0].co2,
    ).toBe(0)
    for (const amount of [-1, NaN, Infinity, 0])
      expect(() =>
        calculateSavings(content, [{ ...input[0], amount }]),
      ).toThrow()
    expect(() =>
      calculateSavings(content, [{ ...input[0], category: 'Textile' }]),
    ).toThrow()
    expect(() =>
      calculateSavings(content, [
        { ...input[0], options: { grown: 'invented' } },
      ]),
    ).toThrow()
  })
  it('counts one report once across two tutorial tasks, with idempotent confirmation and unchanged challenge nodes', async () => {
    const db = setup()
    await save(db)
    for (const challengeId of ['a', 'b', 'a'])
      await confirmHabitSavings(
        models,
        'user',
        challengeId,
        `task:node-${challengeId}`,
        'check-in',
        tables,
        db as any,
      )
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(25)
    expect(
      db.get('events', { id: 'check-in' }).savingsChallengeIds.sort(),
    ).toEqual(['a', 'b'])
    for (const challengeId of ['a', 'b']) {
      const state = db.get('progress', { userId: 'user', challengeId })
      expect(state.currentNodeId).toBe('next-node')
      expect(state.deferredLcaRequests).toEqual([])
      expect(state.lcaResponses).toBeUndefined()
      expect(
        db.get('links', {
          id: linkId('user', challengeId, `task:node-${challengeId}`),
        }).checkInId,
      ).toBe('check-in')
    }
  })
  it('updates only the savings delta and rejects stale edits', async () => {
    const db = setup()
    await save(db)
    await save(db, 8, 1)
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(28)
    await expect(save(db, 9, 1)).rejects.toThrow('another window')
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(28)
  })
  it('retries after another submission updates the profile without losing either contribution', async () => {
    const db = setup()
    db.beforeWrite = () =>
      db.put(
        'profile',
        { id: 'user' },
        { impactVersion: 1, totalCo2Avoided: 27, co2AvoidedFood: 27 },
      )
    await save(db)
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(32)
  })
  it('rolls back both source and profile when storage fails', async () => {
    const db = setup()
    db.fail = true
    await expect(save(db)).rejects.toThrow('Storage unavailable')
    expect(db.get('events', { id: 'check-in' }).savingsStatus).toBeUndefined()
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(20)
  })
  it('keeps habit savings when a legacy challenge report is saved later', async () => {
    const db = setup()
    await save(db)
    await commitImpact({
      db: db as any,
      sourceTable: 'progress',
      sourceKey: { userId: 'user', challengeId: 'a' },
      profileTable: 'profile',
      userId: 'user',
      prepare: async (source) => ({
        patch: { lcaResponses: entries(3) },
        watched: ['lcaResponses'],
        oldEntries: source.lcaResponses,
        oldDomain: 'Food',
        entries: entries(3),
        domain: 'Food',
      }),
    })
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(28)
  })
  it('records no-savings explicitly and removes only this report’s contribution', async () => {
    const db = setup()
    await save(db)
    await saveCheckInReport(db as any, {
      userId: 'user',
      checkInId: 'check-in',
      domain: 'Food',
      status: 'NONE',
      entries: [],
      expectedVersion: 1,
      tables,
    })
    await confirmHabitSavings(
      models,
      'user',
      'a',
      'task:node-a',
      'check-in',
      tables,
      db as any,
    )
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(20)
    expect(
      db.get('progress', { userId: 'user', challengeId: 'a' })
        .deferredLcaRequests,
    ).toEqual([])
  })
  it('locks shared reports after final challenge review, including a completion racing with save', async () => {
    const db = setup()
    await save(db)
    await confirmHabitSavings(
      models,
      'user',
      'a',
      'task:node-a',
      'check-in',
      tables,
      db as any,
    )
    db.beforeWrite = () => {
      db.get('progress', { userId: 'user', challengeId: 'a' }).lcaFinalizedAt =
        '2026-11-26T12:00:00Z'
    }
    const version = db.get('events', { id: 'check-in' }).savingsVersion
    await expect(save(db, 8, version)).rejects.toThrow('locked')
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(25)
  })
  it('rejects another user and mismatched events', async () => {
    const db = setup()
    await save(db)
    await expect(
      saveCheckInReport(db as any, {
        userId: 'other',
        checkInId: 'check-in',
        domain: 'Food',
        status: 'NONE',
        entries: [],
        expectedVersion: 1,
        tables,
      }),
    ).rejects.toThrow()
    await expect(
      confirmHabitSavings(
        models,
        'user',
        'a',
        'task:node-a',
        'another-event',
        tables,
        db as any,
      ),
    ).rejects.toThrow('Select a habit check-in')
  })
  it('shares the final tutorial report when completion reuses its task request ID', async () => {
    const db = setup()
    await save(db)
    const state = db.get('progress', { userId: 'user', challengeId: 'a' })
    state.active = false
    state.lcaResponses = entries(20)
    state.deferredLcaRequests = [
      { ...request('node-a'), context: 'completion' },
      request('another-task'),
    ]
    await confirmHabitSavings(
      models,
      'user',
      'a',
      'task:node-a',
      'check-in',
      tables,
      db as any,
    )
    const result = db.get('progress', { userId: 'user', challengeId: 'a' })
    expect(result.pendingStoryPrompt).toBe(true)
    expect(result.lcaFinalizedAt).toBeTruthy()
    expect(result.lcaResponses).toEqual(entries(20))
    expect(result.deferredLcaRequests).toHaveLength(1)
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(25)
    await expect(
      save(db, 8, db.get('events', { id: 'check-in' }).savingsVersion),
    ).rejects.toThrow('locked')
  })
  it('requires confirmation of the report version the user actually reviewed', async () => {
    const db = setup()
    await save(db)
    await choose(db)
    db.get('progress', {
      userId: 'user',
      challengeId: 'a',
    }).deferredLcaRequests = [request('node-a')]
    await expect(
      confirmExistingHabitSavings(
        models,
        'user',
        'a',
        'task:node-a',
        'check-in',
        tables,
        db as any,
        0,
      ),
    ).rejects.toThrow('changed')
    expect(
      db.get('progress', { userId: 'user', challengeId: 'a' })
        .deferredLcaRequests,
    ).toHaveLength(1)
  })
  it('reads newly linked challenge habits consistently across all primary-key query pages', async () => {
    let page = 0
    const db: any = {
      send: async (command: any) => {
        expect(command.constructor.name).toBe('QueryCommand')
        expect(command.input.ConsistentRead).toBe(true)
        expect(command.input.KeyConditionExpression).toBe('userId = :user')
        page++
        return page === 1
          ? {
              Items: [],
              LastEvaluatedKey: { userId: 'user', challengeId: 'a' },
            }
          : {
              Items: [
                {
                  userId: 'user',
                  challengeId: 'b',
                  selectedHabitId: 'habit',
                  active: true,
                },
                {
                  userId: 'other',
                  challengeId: 'c',
                  selectedHabitId: 'habit',
                  active: true,
                },
              ],
            }
      },
    }
    expect(await habitChallengeIds(db, 'progress', 'user', 'habit')).toEqual([
      'b',
    ])
    expect(page).toBe(2)
  })
  it('resolves pending LCA only for explicitly selected check-ins without changing totals or nodes', async () => {
    const db = setup()
    await choose(db, 'a')
    await choose(db, 'b')
    await save(db, 5, db.get('events', { id: 'check-in' }).savingsVersion)
    await syncHabitTutorials(models, 'user', 'habit', tables, db as any)
    await syncHabitTutorials(models, 'user', 'habit', tables, db as any)
    for (const challengeId of ['a', 'b']) {
      const state = db.get('progress', { userId: 'user', challengeId })
      expect(state.deferredLcaRequests).toEqual([])
      expect(state.currentNodeId).toBe('next-node')
      expect(state.lcaResponses).toBeUndefined()
    }
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(25)
  })
  it('clears an accidentally repeated tutorial request without counting a linked report again', async () => {
    const db = setup()
    await save(db)
    await confirmHabitSavings(
      models,
      'user',
      'a',
      'task:node-a',
      'check-in',
      tables,
      db as any,
    )
    db.get('progress', {
      userId: 'user',
      challengeId: 'a',
    }).deferredLcaRequests = [request('node-a')]
    await syncHabitTutorials(models, 'user', 'habit', tables, db as any)
    expect(
      db.get('progress', { userId: 'user', challengeId: 'a' })
        .deferredLcaRequests,
    ).toEqual([])
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(25)
  })
  it('leaves the habit LCA reminder outstanding when its check-in is still unanswered', async () => {
    const db = setup()
    await syncHabitTutorials(models, 'user', 'habit', tables, db as any)
    expect(
      db.get('progress', { userId: 'user', challengeId: 'a' })
        .deferredLcaRequests,
    ).toHaveLength(1)
  })
  it('keeps a tutorial in the habit flow when no dated report exists', async () => {
    const db = setup()
    db.rows.delete(db.key('events', { id: 'check-in' }))
    const selected = await tutorialCheckIn(
      models,
      'user',
      'a',
      'task:node-a',
      tables,
      db as any,
    )
    expect(selected?.tutorial).toBe(true)
    expect(selected?.item).toBeNull()
    expect(selected?.records).toEqual([])
  })
  it('reuses a real existing habit check-in even if it predates challenge selection', async () => {
    const db = setup()
    db.get('events', { id: 'check-in' }).challengeIds = []
    db.get('events', { id: 'check-in' }).occurredAt = '2026-11-20T10:00:00Z'
    const selected = await tutorialCheckIn(
      models,
      'user',
      'a',
      'task:node-a',
      tables,
      db as any,
    )
    expect(selected?.item?.id).toBe('check-in')
  })
  it('merges one task report without deleting another task or unassigned legacy savings', () => {
    const state = {
      deferredLcaRequests: [request('node-a')],
      lcaResponses: [
        { id: 'legacy', co2: 2 },
        { id: 'other', sourceRequestId: 'task:other', co2: 3 },
        { id: 'old', sourceRequestId: 'task:node-a', co2: 4 },
      ],
    }
    const merged = mergeChallengeSavings(state, entries(5), 'task:node-a')
    expect(merged.map((row) => row.id)).toEqual(['legacy', 'other', 'product'])
    expect(merged[2].sourceRequestId).toBe('task:node-a')
    expect(
      mergeChallengeSavings(state, [], 'task:node-a').map((row) => row.id),
    ).toEqual(['legacy', 'other'])
    expect(() =>
      mergeChallengeSavings(state, entries(), 'task:unknown'),
    ).toThrow()
  })
  it('validates products from several domains and updates each profile category by its own delta', async () => {
    const contents = ['Food', 'Textile'].map((domain) => ({
      domain,
      products: [
        { name: domain, category: domain, co2: domain === 'Food' ? 2 : 3 },
      ],
      categoryOptions: [{ category: domain, options: {}, optionGroups: [] }],
    }))
    const mixed = calculateMultiDomainSavings(
      contents,
      contents.map((content) => ({
        id: content.domain,
        domain: content.domain,
        category: content.domain,
        waste_type: content.domain,
        options: {},
        amount: 2,
      })),
      'Food',
    )
    expect(mixed.map((row) => row.co2)).toEqual([4, 6])
    const db = setup()
    await saveCheckInReport(db as any, {
      userId: 'user',
      checkInId: 'check-in',
      domain: 'Food',
      status: 'REPORTED',
      entries: mixed,
      expectedVersion: 0,
      tables,
    })
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(30)
    expect(db.get('profile', { id: 'user' }).co2AvoidedFood).toBe(24)
    expect(db.get('profile', { id: 'user' }).co2AvoidedTextile).toBe(6)
    await saveCheckInReport(db as any, {
      userId: 'user',
      checkInId: 'check-in',
      domain: 'Textile',
      status: 'REPORTED',
      entries: [mixed[1]],
      expectedVersion: 1,
      tables,
    })
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(26)
    expect(db.get('profile', { id: 'user' }).co2AvoidedFood).toBe(20)
    expect(db.get('profile', { id: 'user' }).co2AvoidedTextile).toBe(6)
  })
})

describe('deliberate tutorial occurrence links', () => {
  it('does not confirm or attach a report merely by viewing or saving it', async () => {
    const db = setup()
    await save(db)
    await tutorialCheckIn(models, 'user', 'a', 'task:node-a', tables, db as any)
    await syncHabitTutorials(models, 'user', 'habit', tables, db as any)
    expect(
      db.get('links', { id: linkId('user', 'a', 'task:node-a') }),
    ).toBeUndefined()
    expect(
      db.get('progress', { userId: 'user', challengeId: 'a' })
        .deferredLcaRequests,
    ).toHaveLength(1)
    await expect(
      confirmExistingHabitSavings(
        models,
        'user',
        'a',
        'task:node-a',
        'check-in',
        tables,
        db as any,
      ),
    ).rejects.toThrow('Select a habit check-in')
  })
  it('binds one real check-in, completes only that task, and leaves its LCA outstanding until the canonical report is saved', async () => {
    const db = setup()
    const before = structuredClone(db.get('profile', { id: 'user' }))
    const selection = await choose(db)
    expect(selection.checkInId).toBe('check-in')
    expect(selection.task).toMatchObject({
      userId: 'user',
      taskCode: 'tutorial',
      taskCountry: 'gb',
      challengeId: 'a',
      completed: true,
    })
    expect(
      db.get('tasks', {
        userId: 'user',
        'taskCode#taskCountry#challengeId': 'tutorial#gb#a',
      }).completed,
    ).toBe(true)
    expect(
      db.get('progress', { userId: 'user', challengeId: 'a' }),
    ).toMatchObject({ currentNodeId: 'next-node', explicitHabitLinks: true })
    expect(
      db.get('progress', { userId: 'user', challengeId: 'a' })
        .deferredLcaRequests,
    ).toHaveLength(1)
    expect(db.get('profile', { id: 'user' })).toEqual(before)
    await save(db, 5, 1)
    await syncHabitTutorials(models, 'user', 'habit', tables, db as any)
    expect(
      db.get('progress', { userId: 'user', challengeId: 'a' })
        .deferredLcaRequests,
    ).toEqual([])
    expect(
      db.get('progress', { userId: 'user', challengeId: 'b' })
        .deferredLcaRequests,
    ).toHaveLength(1)
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(25)
  })
  it('replaces a pointer without copying products or changing totals, and refuses stale link replacements', async () => {
    const db = setup()
    await save(db)
    await choose(db)
    db.put(
      'events',
      { id: 'later' },
      {
        userId: 'user',
        habitId: 'habit',
        occurredAt: '2026-11-26T09:00:00Z',
        savingsVersion: 0,
        savingsStatus: 'NONE',
        savingsEntries: [],
      },
    )
    const before = structuredClone(
      db.get('events', { id: 'check-in' }).savingsEntries,
    )
    await selectTutorialCheckIn(
      models,
      'user',
      {
        challengeId: 'a',
        requestId: 'task:node-a',
        checkInId: 'later',
        expectedVersion: 0,
        expectedCheckInId: 'check-in',
      },
      tables,
      db as any,
    )
    expect(
      db.get('links', { id: linkId('user', 'a', 'task:node-a') }).checkInId,
    ).toBe('later')
    expect(db.get('events', { id: 'check-in' }).savingsEntries).toEqual(before)
    expect(db.get('events', { id: 'later' }).savingsEntries).toEqual([])
    expect(db.get('profile', { id: 'user' }).totalCo2Avoided).toBe(25)
    await expect(
      selectTutorialCheckIn(
        models,
        'user',
        {
          challengeId: 'a',
          requestId: 'task:node-a',
          checkInId: 'check-in',
          expectedVersion: 3,
          expectedCheckInId: 'check-in',
        },
        tables,
        db as any,
      ),
    ).rejects.toThrow('selected occurrence changed')
  })
  it('makes retries idempotent and refuses foreign habits, stale reports, unreached tasks and finalized challenges', async () => {
    const db = setup()
    await choose(db)
    await selectTutorialCheckIn(
      models,
      'user',
      {
        challengeId: 'a',
        requestId: 'task:node-a',
        checkInId: 'check-in',
        expectedVersion: 0,
      },
      tables,
      db as any,
    )
    expect(db.get('events', { id: 'check-in' }).savingsVersion).toBe(1)
    db.put('events', { id: 'foreign' }, { userId: 'other', habitId: 'habit' })
    await expect(choose(db, 'b', 'foreign')).rejects.toThrow(
      'Check-in not found',
    )
    await expect(
      selectTutorialCheckIn(
        models,
        'user',
        {
          challengeId: 'b',
          requestId: 'task:node-b',
          checkInId: 'check-in',
          expectedVersion: 0,
        },
        tables,
        db as any,
      ),
    ).rejects.toThrow('report changed')
    db.get('progress', {
      userId: 'user',
      challengeId: 'b',
    }).deferredLcaRequests = []
    await expect(choose(db, 'b')).rejects.toThrow('Start this task')
    db.get('progress', {
      userId: 'user',
      challengeId: 'b',
    }).deferredLcaRequests = [request('node-b')]
    db.get('progress', { userId: 'user', challengeId: 'b' }).lcaFinalizedAt =
      '2026-11-26T10:00:00Z'
    await expect(choose(db, 'b')).rejects.toThrow('locked')
  })
  it('never finalizes a completion review as a side effect of selecting its occurrence', async () => {
    const db = setup()
    await save(db)
    db.get('progress', {
      userId: 'user',
      challengeId: 'a',
    }).deferredLcaRequests = [{ ...request('node-a'), context: 'completion' }]
    await choose(db)
    const state = db.get('progress', { userId: 'user', challengeId: 'a' })
    expect(state.deferredLcaRequests).toHaveLength(1)
    expect(state.deferredLcaRequests[0].context).toBe('completion')
    expect(state.lcaFinalizedAt).toBeUndefined()
    expect(state.pendingStoryPrompt).toBeUndefined()
  })
  it('locks the referenced occurrence only, preserving the ability to edit other check-ins', async () => {
    const db = setup()
    await choose(db)
    const state = db.get('progress', { userId: 'user', challengeId: 'a' })
    state.lcaFinalizedAt = '2026-11-26T10:00:00Z'
    await expect(save(db, 5, 1)).rejects.toThrow('locked')
    db.put(
      'events',
      { id: 'unlinked' },
      {
        userId: 'user',
        habitId: 'habit',
        occurredAt: '2026-11-25T10:00:00Z',
        challengeIds: ['a'],
        savingsVersion: 0,
      },
    )
    await expect(
      saveCheckInReport(db as any, {
        userId: 'user',
        checkInId: 'unlinked',
        domain: 'Food',
        status: 'REPORTED',
        entries: entries(),
        expectedVersion: 0,
        tables,
      }),
    ).resolves.toMatchObject({ id: 'unlinked' })
  })
  it('selects the immediately preceding occurrence by actual time, without skipping unanswered or no-savings events', () => {
    const event = (id: string, occurredAt: string, savingsStatus: string) => ({
      id,
      occurredAt,
      savingsStatus,
      userId: 'user',
      habitId: 'habit',
    })
    const current = event('current', '2026-11-26T10:00:00Z', 'UNREPORTED')
    const previous = event(
      'previous',
      '2026-11-25T12:00:00+02:00',
      'UNREPORTED',
    )
    const old = event('old', '2026-11-24T10:00:00Z', 'REPORTED')
    const history = [
      old,
      previous,
      event('future', '2026-11-27T10:00:00Z', 'REPORTED'),
      { ...previous, userId: 'other', id: 'foreign' },
    ]
    expect(previousCheckIn(history, current)?.id).toBe('previous')
    expect(
      previousCheckIn(
        history.map((item) =>
          item.id === 'previous' ? { ...item, savingsStatus: 'NONE' } : item,
        ),
        current,
      )?.id,
    ).toBe('previous')
    expect(previousCheckIn(history, old)).toBeNull()
  })
})
