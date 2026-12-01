export function evaluateTransition(
  node: any,
  actionType: string,
  actionData: any,
) {
  const transitions = Array.isArray(node.transitions) ? node.transitions : []

  if (actionType === 'HABIT_SELECT' && actionData?.habitId) {
    const transition = transitions.find(
      (t: any) =>
        t.condition.type === 'equal' &&
        t.condition.keyValue === actionData.habitId,
    )
    if (transition) return transition
  }

  if (actionData?.choice) {
    const transition = transitions.find(
      (t: any) =>
        t.condition.type === 'equal' &&
        (t.label === actionData.choice ||
          t.condition.keyValue === actionData.choice),
    )
    if (transition) return transition
  }

  const alwaysTransition = transitions.find(
    (t: any) => t.condition.type === 'always',
  )

  if (alwaysTransition) return alwaysTransition

  return null
}
