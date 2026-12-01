import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'

import type { Schema } from 'amplify/data/resource'

import { amplifyClient } from '@/utils/amplifyClient'
import { throwIfErrors } from '@/utils/amplifyUtils'
import { useAppContext } from '@/hooks/useAppContext'

type CreateReportInput = Partial<Schema['Report']['createType']>

export function useReports() {
  const context = useAppContext()

  const createMutation = useMutation({
    mutationFn: async (
      reportData: Omit<CreateReportInput, 'reporterId' | 'country'>,
    ) => {
      const { data, errors } = await amplifyClient.models.Report.create({
        ...reportData,
        reporterId: context.userId,
        country: context.userCountry,
      })

      throwIfErrors(errors)

      return data
    },
    onSuccess: () => {
      toast.success('Sucesfully sent report')
    },
    onError: (error) => {
      toast.error('Something went wrong while sending the report', {
        description: error.message,
      })
    },
  })

  return {
    createReport: createMutation.mutate,
    createReportAsync: createMutation.mutateAsync,
  }
}
