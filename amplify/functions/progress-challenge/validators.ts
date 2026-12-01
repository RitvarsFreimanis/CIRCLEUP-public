import { calculateMultiDomainSavings, savingsTotal } from '../../shared/lca-calculation'
import { listAll, safeJsonParse } from './utils'

interface ValidationResult {
  valid: boolean
  canProgress: boolean
  metadata: any
}

export async function validateAction(
  client: any,
  currentNode: any,
  actionType: string,
  actionData: any,
  userCountry: string,
  userChallengeData?: any,
  challengeData?: any,
): Promise<ValidationResult> {
  switch (actionType) {
    case 'QUIZ_SUBMIT':
      return validateQuizSubmission(
        client,
        currentNode,
        actionData,
        userCountry,
      )
    case 'LCA_SUBMIT':
      return validateLCASubmission(
        client,
        currentNode,
        actionData,
        userCountry,
        userChallengeData,
        challengeData,
      )
    case 'CONTINUE':
      return validateContinue()
    case 'GO_BACK':
      return validateGoBack(currentNode)
    case 'CLEAR_PENDING_LCA':
      return validateContinue()
    case 'SKIP_STORY_PROMPT':
      return validateContinue()
    case 'HABIT_SELECT':
      return validateHabitSelection(
        client,
        currentNode,
        actionData,
        userCountry,
        userChallengeData,
      )
    case 'JUMP_TO_NODE':
      return validateContinue()
    default:
      return {
        valid: false,
        canProgress: false,
        metadata: { error: 'Unknown action type' },
      }
  }
}

async function validateQuizSubmission(
  client: any,
  node: any,
  actionData: any,
  userCountry: string,
): Promise<ValidationResult> {
  const { data: quiz } = await client.models.ContentQuiz.get({
    code: node.contentCode,
    country: userCountry,
  })

  if (!quiz) {
    throw new Error('Quiz content not found')
  }
  const questions = (safeJsonParse(quiz.questions, []) as Array<any>).map(
    (q: any) => ({
      ...q,
      answers: safeJsonParse(q.answers, []) as Array<any>,
    }),
  )
  const userAnswers = actionData?.answers

  if (
    questions.length === 0 ||
    !Array.isArray(userAnswers) ||
    userAnswers.length !== questions.length
  ) {
    throw new Error('Invalid number of answers')
  }

  let correctCount = 0
  const questionResults: Array<{ questionIndex: number; correct: boolean }> = []
  const answeredQuestions = new Set<number>()

  for (const answer of userAnswers) {
    const questionIndex = answer?.questionIndex

    if (
      !Number.isInteger(questionIndex) ||
      questionIndex < 0 ||
      questionIndex >= questions.length ||
      answeredQuestions.has(questionIndex)
    ) {
      throw new Error('Invalid or duplicate question index')
    }

    answeredQuestions.add(questionIndex)

    const question = questions[questionIndex]

    // Accept the old payload too, while older app versions remain open.
    const selectedIndexes =
      answer.selectedOptionIndexes ??
      (Number.isInteger(answer.selectedOptionIndex)
        ? [answer.selectedOptionIndex]
        : undefined)

    if (
      !Array.isArray(selectedIndexes) ||
      selectedIndexes.length === 0 ||
      selectedIndexes.some(
        (index: any) =>
          !Number.isInteger(index) ||
          index < 0 ||
          index >= question.answers.length,
      ) ||
      new Set(selectedIndexes).size !== selectedIndexes.length
    ) {
      throw new Error('Invalid selected answers')
    }

    const correctIndexes = question.answers
      .map((option: any, index: number) =>
        option.correct === true ? index : -1,
      )
      .filter((index: number) => index !== -1)

    if (correctIndexes.length === 0) {
      throw new Error('Quiz question has no correct answers configured')
    }

    const isCorrect =
      selectedIndexes.length === correctIndexes.length &&
      selectedIndexes.every((index: number) =>
        correctIndexes.includes(index),
      )

    if (isCorrect) {
      correctCount++
    }

    questionResults.push({
      questionIndex,
      correct: isCorrect,
    })
  }

  const scorePercentage = Math.round((correctCount / questions.length) * 100)
  const passed = scorePercentage >= quiz.passingScore

  return {
    valid: true,
    canProgress: passed,
    metadata: {
      score: scorePercentage,
      passed,
      correctCount,
      totalQuestions: questions.length,
      questionResults,
    },
  }
}

async function validateLCASubmission(
  client: any,
  node: any,
  actionData: any,
  userCountry: string,
  userChallengeData?: any,
  challengeData?: any,
): Promise<ValidationResult> {
  const { entries } = actionData

  if (!challengeData) {
    throw new Error('Challenge not found')
  }

  const { data: lcaList } = await client.models.ContentLca.list({
    filter: {
      country: { eq: userCountry },
    },
    limit: 10000000,
  })

  if (!lcaList || lcaList.length === 0) {
    throw new Error('LCA content not found')
  }

  const validatedEntries = calculateMultiDomainSavings(lcaList, entries, challengeData.category)
  const totalCO2 = savingsTotal(validatedEntries)

  return {
    valid: true,
    canProgress: true,
    metadata: {
      entries: validatedEntries,
      totalCO2,
      entriesCount: entries.length,
    },
  }
}

function validateContinue(): ValidationResult {
  return { valid: true, canProgress: true, metadata: {} }
}

function validateGoBack(currentNode: any): ValidationResult {
  // Only prevent going back FROM diagnostic_quiz nodes
  if (currentNode.type === 'diagnostic_quiz') {
    return {
      valid: false,
      canProgress: false,
      metadata: { error: 'Cannot navigate back from diagnostic nodes' },
    }
  }

  if (!currentNode.previousNodeId) {
    return {
      valid: false,
      canProgress: false,
      metadata: { error: 'No previous node available for back navigation' },
    }
  }

  return {
    valid: true,
    canProgress: true,
    metadata: {},
  }
}

async function validateDashboardCompletion(
  client: any,
  currentNode: any,
  actionData: any,
  userCountry: string,
  userChallengeData?: any,
): Promise<ValidationResult> {
  const { userId, challengeId } = actionData

  if (currentNode.type !== 'dashboard') {
    return {
      valid: false,
      canProgress: false,
      metadata: { error: 'Current node is not a dashboard' },
    }
  }

  return {
    valid: true,
    canProgress: true,
    metadata: { tasksCompleted: 0, tasksRequired: 0 },
  }
}

async function validateHabitSelection(
  client: any,
  currentNode: any,
  actionData: any,
  userCountry: string,
  userChallengeData?: any,
): Promise<ValidationResult> {
  const { habitId, userId, challengeId } = actionData

  const habitSelectionOnly = currentNode.type !== 'habit_selection'
  if (habitSelectionOnly) {
    // The tracker can be opened from a tutorial task. Selecting a habit there
    // must not jump or advance the current challenge node.
    let hasTutorial = false
    if (currentNode.type === 'task') {
      const content = await client.models.ContentTask.get({ code: currentNode.contentCode, country: userCountry })
      if (content.errors?.length) throw new Error(content.errors[0].message)
      hasTutorial = content.data?.tutorial === true
    }
    if (!hasTutorial) {
      const tasks = await listAll<any>(client.models.UserTaskProgress.list, {
        filter: { userId: { eq: userId }, challengeId: { eq: challengeId } },
      })
      for (const task of tasks) {
        if (task.userId !== userId || task.challengeId !== challengeId || task.completed) continue
        const content = await client.models.ContentTask.get({ code: task.taskCode, country: task.taskCountry })
        if (content.errors?.length) throw new Error(content.errors[0].message)
        if (content.data?.tutorial === true) { hasTutorial = true; break }
      }
    }
    if (!hasTutorial) return { valid: false, canProgress: false,
      metadata: { error: 'Current node is not a habit selection node or an unfinished tutorial task' } }
  }

  if (userChallengeData?.selectedHabitId) {
    return {
      valid: false,
      canProgress: false,
      metadata: {
        error: 'Habit already selected for this challenge',
        selectedHabitId: userChallengeData.selectedHabitId,
      },
    }
  }

  const { data: challengeHabits, errors } =
    await client.models.ChallengeHabit.list({
      filter: { challengeId: { eq: challengeId } },
      limit: 10000000,
    })

  if (errors?.length)
    throw new Error(`Error fetching challenge habits: ${errors[0].message}`)

  const selectedChallengeHabit = challengeHabits?.find(
    (ch: any) => ch.habitId === habitId,
  )

  if (!selectedChallengeHabit) {
    return {
      valid: false,
      canProgress: false,
      metadata: { error: 'Selected habit is not available for this challenge' },
    }
  }

  const { data: habit, errors: habitErrors } = await client.models.Habit.get({
    id: habitId,
  })

  if (habitErrors?.length || !habit) {
    return {
      valid: false,
      canProgress: false,
      metadata: { error: 'Invalid habit selection' },
    }
  }

  return {
    valid: true,
    canProgress: true,
    metadata: {
      habitId,
      habitSelectionOnly,
      requiredCompletions: selectedChallengeHabit.requiredCompletions,
      secondsBetweenCheckIn: habit.secondsBetweenCheckIn || 86400,
    },
  }
}
