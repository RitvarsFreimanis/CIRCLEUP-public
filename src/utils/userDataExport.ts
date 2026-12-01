import * as XLSX from 'xlsx'

export interface UserData {
  userProfile: any
  household: any
  group: any
  challengeData: Array<any>
  taskProgress: Array<any>
  personalTasks: Array<any>
  personalTaskProgress: Array<any>
  habitProgress: Array<any>
  notes: Array<any>
  stories: Array<any>
  sentInvites: Array<any>
  receivedInvites: Array<any>
  habitCheckIns?: Array<any>
  habitLcaEntries?: Array<any>
  challengeHabitOccurrences?: Array<any>
  exportSchemaVersion?: number
  exportedAt?: string
  badges: Array<any>
}

export type BatchResult =
  | {
      projectId: string
      success: true
      data: UserData
    }
  | {
      projectId: string
      success: false
      error: string
    }

const flattenObject = (
  obj: any,
  prefix = '',
  result: Record<string, any> = {},
): Record<string, any> => {
  for (const key in obj) {
    const value = obj[key]
    const newKey = prefix ? `${prefix}.${key}` : key

    if (value === null || value === undefined) {
      result[newKey] = ''
    } else if (Array.isArray(value)) {
      result[newKey] = JSON.stringify(value)
    } else if (typeof value === 'object' && !(value instanceof Date)) {
      flattenObject(value, newKey, result)
    } else {
      result[newKey] = value
    }
  }
  return result
}

const challengeFields = [
  'challengeId',
  'challengeTitle',
  'challengeAdminTitle',
  'selectedHabitId',
  'selectedHabitTitle',
  'stage',
  'active',
  'quizAttempts',
  'lcaResponses',
  'diagnosticResponses',
  'startedAt',
  'completedAt',
  'habitSelectedAt',
  'habitRequiredCompletions',
  'habitCompletedOccurrences',
  'habitSlots',
  'habitCheckInIds',
  'habitCo2Kg',
  'habitScope',
]

const profileFields = ['country', 'interests', 'projectId', 'createdAt']

const habitFields = [
  'habitId',
  'habitTitle',
  'totalCompletions',
  'currentStreak',
  'lastCheckInAt',
  'createdAt',
]

const badgeFields = ['badgeCode', 'dateEarned']

export const buildSingleUserRows = (
  userData: UserData,
): Array<Array<string>> => {
  const rows: Array<Array<string>> = []

  rows.push(['Section', 'Field', 'Value'])
  rows.push([])

  rows.push(['USER PROFILE'])
  const profileFlat = flattenObject(userData.userProfile)
  Object.entries(profileFlat).forEach(([key, value]) => {
    if (profileFields.includes(key)) {
      rows.push(['Profile', key, String(value)])
    }
  })
  rows.push([])

  if (userData.household) {
    rows.push(['HOUSEHOLD'])
    const householdFlat = flattenObject(userData.household)
    Object.entries(householdFlat).forEach(([key, value]) => {
      if (['id', 'createdAt'].includes(key)) {
        rows.push(['Household', key, String(value)])
      }
    })
    rows.push([])
  }

  if (userData.group) {
    rows.push(['GROUP'])
    const groupFlat = flattenObject(userData.group)
    Object.entries(groupFlat).forEach(([key, value]) => {
      rows.push(['Group', key, String(value)])
    })
    rows.push([])
  }

  if (userData.challengeData.length > 0) {
    rows.push(['CHALLENGE DATA'])
    userData.challengeData.forEach((challenge, idx) => {
      const challengeFlat = flattenObject(challenge)
      Object.entries(challengeFlat).forEach(([key, value]) => {
        if (challengeFields.includes(key)) {
          rows.push([`Challenge ${idx + 1}`, key, String(value)])
        }
      })
      rows.push([])
    })
  }

  if (userData.taskProgress.length > 0) {
    rows.push(['TASK PROGRESS'])
    userData.taskProgress.forEach((task, idx) => {
      const taskFlat = flattenObject(task)
      Object.entries(taskFlat).forEach(([key, value]) => {
        if (key !== 'userId') {
          rows.push([`Task ${idx + 1}`, key, String(value)])
        }
      })
      rows.push([])
    })
  }

  if (userData.personalTasks.length > 0) {
    rows.push(['PERSONAL TASKS'])
    userData.personalTasks.forEach((task, idx) => {
      const taskFlat = flattenObject(task)
      Object.entries(taskFlat).forEach(([key, value]) => {
        if (
          ![
            'ownerId',
            'startDate',
            'endDate',
            'createdAt',
            'assignedByAdmin',
            'updatedAt',
          ].includes(key)
        ) {
          rows.push([`Personal Task ${idx + 1}`, key, String(value)])
        }
      })
      rows.push([])
    })
  }

  if (userData.personalTaskProgress.length > 0) {
    rows.push(['PERSONAL TASK PROGRESS'])
    userData.personalTaskProgress.forEach((progress, idx) => {
      const progressFlat = flattenObject(progress)
      Object.entries(progressFlat).forEach(([key, value]) => {
        if (!['userId', 'createdAt'].includes(key)) {
          rows.push([`Personal Progress ${idx + 1}`, key, String(value)])
        }
      })
      rows.push([])
    })
  }

  if (userData.habitProgress.length > 0) {
    rows.push(['HABIT PROGRESS'])
    userData.habitProgress.forEach((habit, idx) => {
      const habitFlat = flattenObject(habit)
      Object.entries(habitFlat).forEach(([key, value]) => {
        if (habitFields.includes(key)) {
          rows.push([`Habit ${idx + 1}`, key, String(value)])
        }
      })
      rows.push([])
    })
  }

  if (userData.badges.length > 0) {
    rows.push(['BADGES'])
    userData.badges.forEach((badge, idx) => {
      const badgeFlat = flattenObject(badge)
      Object.entries(badgeFlat).forEach(([key, value]) => {
        if (badgeFields.includes(key)) {
          rows.push([`Badge ${idx + 1}`, key, String(value)])
        }
      })
      rows.push([])
    })
  }

  for (const [heading, label, values] of habitExportSections(userData)) {
    if (!values.length) continue
    rows.push([heading])
    values.forEach((value, index) => {
      Object.entries(flattenObject(value)).forEach(([key, cell]) => {
        if (key !== 'userId')
          rows.push([`${label} ${index + 1}`, key, String(cell)])
      })
      rows.push([])
    })
  }
  return rows
}

export const buildBatchRowsForUserData = (
  userData: UserData,
  currentProjectId: string,
): Array<Array<string>> => {
  const rows: Array<Array<string>> = []

  const pushRow = (
    status: string,
    section: string,
    field: string,
    value: string,
  ) => {
    rows.push([currentProjectId, status, section, field, value])
  }

  pushRow('SUCCESS', 'META', 'projectId', currentProjectId)
  rows.push([])

  pushRow('SUCCESS', 'SECTION', 'USER PROFILE', '')
  const profileFlat = flattenObject(userData.userProfile)
  Object.entries(profileFlat).forEach(([key, value]) => {
    if (profileFields.includes(key)) {
      pushRow('SUCCESS', 'Profile', key, String(value))
    }
  })
  rows.push([])

  if (userData.household) {
    pushRow('SUCCESS', 'SECTION', 'HOUSEHOLD', '')
    const householdFlat = flattenObject(userData.household)
    Object.entries(householdFlat).forEach(([key, value]) => {
      if (['id', 'createdAt'].includes(key)) {
        pushRow('SUCCESS', 'Household', key, String(value))
      }
    })
    rows.push([])
  }

  if (userData.group) {
    pushRow('SUCCESS', 'SECTION', 'GROUP', '')
    const groupFlat = flattenObject(userData.group)
    Object.entries(groupFlat).forEach(([key, value]) => {
      pushRow('SUCCESS', 'Group', key, String(value))
    })
    rows.push([])
  }

  if (userData.challengeData.length > 0) {
    pushRow('SUCCESS', 'SECTION', 'CHALLENGE DATA', '')
    userData.challengeData.forEach((challenge, idx) => {
      const challengeFlat = flattenObject(challenge)
      Object.entries(challengeFlat).forEach(([key, value]) => {
        if (challengeFields.includes(key)) {
          pushRow('SUCCESS', `Challenge ${idx + 1}`, key, String(value))
        }
      })
      rows.push([])
    })
  }

  if (userData.taskProgress.length > 0) {
    pushRow('SUCCESS', 'SECTION', 'TASK PROGRESS', '')
    userData.taskProgress.forEach((task, idx) => {
      const taskFlat = flattenObject(task)
      Object.entries(taskFlat).forEach(([key, value]) => {
        if (key !== 'userId') {
          pushRow('SUCCESS', `Task ${idx + 1}`, key, String(value))
        }
      })
      rows.push([])
    })
  }

  if (userData.personalTasks.length > 0) {
    pushRow('SUCCESS', 'SECTION', 'PERSONAL TASKS', '')
    userData.personalTasks.forEach((task, idx) => {
      const taskFlat = flattenObject(task)
      Object.entries(taskFlat).forEach(([key, value]) => {
        if (
          ![
            'ownerId',
            'startDate',
            'endDate',
            'createdAt',
            'assignedByAdmin',
            'updatedAt',
          ].includes(key)
        ) {
          pushRow('SUCCESS', `Personal Task ${idx + 1}`, key, String(value))
        }
      })
      rows.push([])
    })
  }

  if (userData.personalTaskProgress.length > 0) {
    pushRow('SUCCESS', 'SECTION', 'PERSONAL TASK PROGRESS', '')
    userData.personalTaskProgress.forEach((progress, idx) => {
      const progressFlat = flattenObject(progress)
      Object.entries(progressFlat).forEach(([key, value]) => {
        if (!['userId', 'createdAt'].includes(key)) {
          pushRow('SUCCESS', `Personal Progress ${idx + 1}`, key, String(value))
        }
      })
      rows.push([])
    })
  }

  if (userData.habitProgress.length > 0) {
    pushRow('SUCCESS', 'SECTION', 'HABIT PROGRESS', '')
    userData.habitProgress.forEach((habit, idx) => {
      const habitFlat = flattenObject(habit)
      Object.entries(habitFlat).forEach(([key, value]) => {
        if (habitFields.includes(key)) {
          pushRow('SUCCESS', `Habit ${idx + 1}`, key, String(value))
        }
      })
      rows.push([])
    })
  }

  if (userData.badges.length > 0) {
    pushRow('SUCCESS', 'SECTION', 'BADGES', '')
    userData.badges.forEach((badge, idx) => {
      const badgeFlat = flattenObject(badge)
      Object.entries(badgeFlat).forEach(([key, value]) => {
        if (badgeFields.includes(key)) {
          pushRow('SUCCESS', `Badge ${idx + 1}`, key, String(value))
        }
      })
      rows.push([])
    })
  }

  for (const [heading, label, values] of habitExportSections(userData)) {
    if (!values.length) continue
    pushRow('SUCCESS', 'SECTION', heading, '')
    values.forEach((value, index) => {
      Object.entries(flattenObject(value)).forEach(([key, cell]) => {
        if (key !== 'userId')
          pushRow('SUCCESS', `${label} ${index + 1}`, key, String(cell))
      })
      rows.push([])
    })
  }
  return rows
}

export function buildBatchWorkbook(results: BatchResult[]) {
  const participants: Record<string, any>[] = []
  const challenges: Record<string, any>[] = []
  const tasks: Record<string, any>[] = []
  const personalTasks: Record<string, any>[] = []
  const personalTaskProgress: Record<string, any>[] = []
  const habits: Record<string, any>[] = []
  const badges: Record<string, any>[] = []
  const errors: Record<string, any>[] = []

  results.forEach((result) => {
    if (!result.success) {
      errors.push({
        projectId: result.projectId,
        error: result.error,
      })

      return
    }

    const { data } = result
    const projectId = result.projectId

    // -------------------------
    // PARTICIPANT / GENERAL
    // -------------------------

    const profile = flattenObject(data.userProfile || {})
    const household = flattenObject(data.household || {})
    const group = flattenObject(data.group || {})

    participants.push({
      projectId,

      country: profile.country ?? '',
      interests: profile.interests ?? '',
      registeredAt: profile.createdAt ?? '',

      householdId: household.id ?? '',
      householdCreatedAt: household.createdAt ?? '',

      groupId: group.id ?? '',
      groupName: group.name ?? '',
    })

    // -------------------------
    // CHALLENGES
    // -------------------------

    data.challengeData.forEach((challenge) => {
      const flat = flattenObject(challenge)

      challenges.push({
        projectId,

        challengeId: flat.challengeId ?? '',
        challengeTitle: flat.challengeTitle ?? '',
        challengeAdminTitle: flat.challengeAdminTitle ?? '',
        selectedHabitId: flat.selectedHabitId ?? '',
        selectedHabitTitle: flat.selectedHabitTitle ?? '',
        stage: flat.stage ?? '',
        active: flat.active ?? '',
        quizAttempts: flat.quizAttempts ?? '',
        lcaResponses: flat.lcaResponses ?? '',
        diagnosticResponses: flat.diagnosticResponses ?? '',
        startedAt: flat.startedAt ?? '',
        completedAt: flat.completedAt ?? '',
        habitSelectedAt: flat.habitSelectedAt ?? '',
        habitRequiredCompletions: flat.habitRequiredCompletions ?? '',
        habitCompletedOccurrences: flat.habitCompletedOccurrences ?? '',
        habitSlots: flat.habitSlots ?? '',
        habitCheckInIds: flat.habitCheckInIds ?? '',
        habitCo2Kg: flat.habitCo2Kg ?? '',
        habitScope: flat.habitScope ?? '',
      })
    })

    // -------------------------
    // TASKS
    // -------------------------

    data.taskProgress.forEach((task) => {
      const flat = flattenObject(task)

      tasks.push({
        projectId,
        ...flat,
      })
    })

    // -------------------------
    // PERSONAL TASKS
    // -------------------------

    data.personalTasks.forEach((task) => {
      const flat = flattenObject(task)

      personalTasks.push({
        projectId,
        ...flat,
      })
    })

    // -------------------------
    // PERSONAL TASK PROGRESS
    // -------------------------

    data.personalTaskProgress.forEach((progress) => {
      const flat = flattenObject(progress)

      personalTaskProgress.push({
        projectId,
        ...flat,
      })
    })

    // -------------------------
    // HABITS
    // -------------------------

    data.habitProgress.forEach((habit) => {
      const flat = flattenObject(habit)

      habits.push({
        projectId,

        habitId: flat.habitId ?? '',
        habitTitle: flat.habitTitle ?? '',
        totalCompletions: flat.totalCompletions ?? '',
        currentStreak: flat.currentStreak ?? '',
        lastCheckInAt: flat.lastCheckInAt ?? '',
        createdAt: flat.createdAt ?? '',
      })
    })

    // -------------------------
    // BADGES
    // -------------------------

    data.badges.forEach((badge) => {
      const flat = flattenObject(badge)

      badges.push({
        projectId,
        badgeCode: flat.badgeCode ?? '',
        dateEarned: flat.dateEarned ?? '',
      })
    })
  })

  const workbook = XLSX.utils.book_new()

  const addSheet = (
    rows: Record<string, any>[],
    sheetName: string,
    header?: string[],
  ) => {
    if (rows.length === 0 && !header) {
      return
    }

    const worksheet = XLSX.utils.json_to_sheet(
      rows,
      header ? { header } : undefined,
    )

    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName)
  }

  addSheet(participants, 'Participants')
  addSheet(challenges, 'Challenges')
  addSheet(tasks, 'Tasks')
  addSheet(personalTasks, 'Personal Tasks')
  addSheet(personalTaskProgress, 'Personal Task Progress')
  addSheet(habits, 'Habits')
  addSheet(badges, 'Badges')
  for (const [sectionIndex, sheetName] of [
    'Challenge Behaviour',
    'Habit Check-ins',
    'Habit LCA Entries',
  ].entries()) {
    const rows = results.flatMap((result) =>
      result.success
        ? habitExportSections(result.data)[sectionIndex][2].map((value) => ({
            projectId: result.projectId,
            ...flattenObject(value),
          }))
        : [],
    )
    const keys = [
      [
        'challengeId',
        'challengeTitle',
        'challengeAdminTitle',
        'habitId',
        'habitTitle',
        'occurrenceNumber',
        'requiredCompletions',
        'checkInId',
        'occurredAt',
        'included',
        'manual',
        'scope',
        'savingsStatus',
        'savingsCo2Kg',
        'savingsEntries',
        'savingsVersion',
        'isContextCopy',
      ],
      [
        'id',
        'habitId',
        'habitTitle',
        'occurredAt',
        'savingsStatus',
        'savingsEntries',
        'savingsCo2Kg',
        'includedChallengeIds',
        'challengeIds',
        'savingsDomain',
        'savingsVersion',
      ],
      [
        'sourceKey',
        'checkInId',
        'habitId',
        'habitTitle',
        'occurredAt',
        'savingsStatus',
        'entryIndex',
        'id',
        'domain',
        'waste_type',
        'amount',
        'co2',
        'includedChallengeIds',
        'savingsVersion',
        'isContextCopy',
      ],
    ][sectionIndex]
    addSheet(rows, sheetName, ['projectId', ...keys])
  }
  addSheet(
    [
      {
        section: 'Challenges.lcaResponses',
        description:
          'Existing task/challenge LCA responses, preserved in their original format.',
      },
      {
        section: 'Challenge Behaviour',
        description:
          'Context per challenge slot, including empty slots and LCA status. isContextCopy=true: do not sum these rows across challenges.',
      },
      {
        section: 'Habit Check-ins',
        description:
          'One source row per check-in, including UNREPORTED (no LCA answer yet), NONE (explicitly no savings), and REPORTED. includedChallengeIds contains actual links; challengeIds is the original check-in snapshot.',
      },
      {
        section: 'Habit LCA Entries',
        description:
          'One row per saved product in a source check-in. Sum REPORTED rows here once, using projectId plus sourceKey. These are separate from regular task LCA in Challenges.lcaResponses.',
      },
      {
        section: 'Legacy / missing data',
        description:
          'LEGACY retains historical scope. MISSING_CHECK_IN identifies an unresolved source reference; no report is fabricated. NOT_COMPLETED identifies an empty slot.',
      },
    ],
    'Export Guide',
  )

  if (errors.length > 0) {
    addSheet(errors, 'Errors')
  }

  return workbook
}

function habitExportSections(data: UserData): Array<[string, string, any[]]> {
  return [
    [
      'CHALLENGE BEHAVIOUR',
      'Challenge Behaviour',
      data.challengeHabitOccurrences || [],
    ],
    ['HABIT CHECK-INS', 'Habit Check-in', data.habitCheckIns || []],
    ['HABIT LCA ENTRIES', 'Habit LCA Entry', data.habitLcaEntries || []],
  ]
}

export function rowsToCsv(rows: string[][]) {
  return rows
    .map((row) =>
      row
        .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
        .join(','),
    )
    .join('\n')
}
