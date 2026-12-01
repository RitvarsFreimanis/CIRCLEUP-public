/** Build the GraphQL update; AWSJSON inputs must be serialized strings. */
export function habitSelectionUpdates(
  previousHabitId: string | null | undefined,
  habitId: string,
  selectedAt = new Date().toISOString(),
) {
  return {
    selectedHabitId: habitId,
    ...(previousHabitId !== habitId
      ? {
          habitSelectedAt: selectedAt,
          habitSlots: JSON.stringify([]),
          habitSlotsVersion: 0,
          habitExcludedCheckInIds: [],
        }
      : {}),
  }
}
