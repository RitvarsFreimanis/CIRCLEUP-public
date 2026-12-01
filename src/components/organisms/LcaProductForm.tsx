import { useForm } from '@tanstack/react-form'
import { Plus, Trash2 } from 'lucide-react'
import { useEffect, useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { z } from 'zod'

import { Button } from '@/components/atoms/Button'
import { Checkbox } from '@/components/atoms/Checkbox'
import { Combobox } from '@/components/atoms/Combobox'
import { Input } from '@/components/atoms/Input'
import { Text } from '@/components/atoms/Text'
import { FieldInfo } from '@/utils/utils'

type LCAFormValues = any

// Compare saved inputs, ignoring entry IDs, calculated CO2, and row order.
// Recreating an identical entry or undoing edits does not count as a change.
function lcaEntriesFingerprint(entries: Array<any>): string {
  const rows = entries
    .map((entry) => {
      const options = Object.fromEntries(
        Object.entries(entry.options || {})
          .filter(([, value]) => value !== '' && value != null)
          .sort(([a], [b]) => a.localeCompare(b)),
      )
      const amount = Number(entry.amount)
      return {
        domain: entry.domain || '',
        category: entry.category || '',
        waste_type: entry.waste_type || '',
        amount: Number.isFinite(amount) ? amount : null,
        options,
      }
    })
    .filter(
      (entry) =>
        entry.category ||
        entry.waste_type ||
        Object.keys(entry.options).length > 0 ||
        (entry.amount !== null && entry.amount !== 0),
    )

  return JSON.stringify(rows.map((entry) => JSON.stringify(entry)).sort())
}

function LcaChangesReporter({
  changed,
  onChange,
}: {
  changed: boolean
  onChange?: (changed: boolean) => void
}) {
  useEffect(() => {
    onChange?.(changed)
  }, [changed, onChange])
  return null
}

export function LcaProductForm({
  data,
  templates,
  defaultDomain,
  initialEntries: existingEntries = [],
  onSaveEntries,
  disabled = false,
  allowUnchanged = false,
  saveOnly = false,
  submitLabel,
  onSubmittingChange,
  onChangesChange,
}: {
  data: any
  templates?: any[]
  defaultDomain?: string
  initialEntries?: any[]
  onSaveEntries: (entries: any[]) => Promise<void>
  disabled?: boolean
  allowUnchanged?: boolean
  saveOnly?: boolean
  submitLabel?: string
  onSubmittingChange?: (submitting: boolean) => void
  onChangesChange?: (changed: boolean) => void
}) {
  const { t } = useTranslation(['forms', 'validation', 'common'])
  const argumentsData = data
  const addProductHintId = useId()
  const saveHintId = useId()
  const [initialEntries] = useState(() =>
    existingEntries.map((entry: any) => ({
      id: entry.id,
      domain: entry.domain || defaultDomain || data?.domain || '',
      category: entry.category,
      waste_type: entry.waste_type,
      options: { ...(entry.options || {}) },
      amount: entry.amount,
    })),
  )
  const [baselineFingerprint, setBaselineFingerprint] = useState(() =>
    lcaEntriesFingerprint(initialEntries),
  )

  const createEntrySchema = (categoryOptions: Array<any>) => {
    return z
      .object({
        id: z.string(),
        domain: z.string().optional(),
        category: z.string().min(1, t('validation:categoryRequired')),
        waste_type: z.string().min(1, t('validation:wasteTypeRequired')),
        options: z.record(z.string().min(1)),
        amount: z.number().min(0.01, t('validation:amountMustBeGreater')),
      })
      .superRefine((val, ctx) => {
        const optionsForDomain =
          templates?.find((item) => item.domain === val.domain)
            ?.categoryOptions || categoryOptions
        const category = optionsForDomain.find(
          (c: any) => c.category === val.category,
        )
        const requiredGroups =
          category?.optionGroups?.filter((g: any) => g.required) || []

        for (const group of requiredGroups) {
          if (!val.options[group.name]) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: t('validation:fieldRequired'),
              path: ['options', group.name],
            })
          }
        }
      })
  }

  const dynamicFormSchema = useMemo(() => {
    if (!data?.categoryOptions) {
      return z.object({
        entries: z.array(
          z.object({
            id: z.string(),
            category: z.string().min(1, t('validation:categoryRequired')),
            waste_type: z.string().min(1, t('validation:wasteTypeRequired')),
            options: z.record(z.string()),
            amount: z.number().min(0.01, t('validation:amountMustBeGreater')),
          }),
        ),
      })
    }

    return z.object({
      entries: z.array(createEntrySchema(data.categoryOptions)),
    })
  }, [data, templates, t])

  const form = useForm({
    defaultValues: {
      entries: initialEntries,
    } as LCAFormValues,
    validators: {
      onChange: dynamicFormSchema,
    },
    onSubmit: async ({ value }) => {
      if (
        disabled ||
        (!allowUnchanged &&
          lcaEntriesFingerprint(value.entries) === baselineFingerprint)
      )
        return
      const _entries = value.entries.map((e) => ({
        id: e.id,
        domain: e.domain,
        category: e.category,
        waste_type: e.waste_type,
        options: e.options,
        amount: e.amount,
      }))

      onSubmittingChange?.(true)
      try {
        await onSaveEntries(_entries)
        setBaselineFingerprint(lcaEntriesFingerprint(_entries))
      } catch (e) {
        console.error(e)
        toast.error(t('forms:failedSaveEntries'), {
          description: e instanceof Error ? e.message : undefined,
        })
      } finally {
        onSubmittingChange?.(false)
      }
    },
  })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        e.stopPropagation()
        form.handleSubmit()
      }}
      className="w-full flex flex-col gap-6"
    >
      <fieldset disabled={disabled} className="contents">
        <form.Field name="entries" mode="array">
          {(field) => {
            return (
              <div className="flex flex-col items-center gap-4">
                {field.state.value.map((rootField, i) => (
                  <form.Subscribe
                    key={rootField.id}
                    selector={(state) => state.values.entries[i]?.domain}
                  >
                    {(domain) => {
                      const data =
                        templates?.find((item) => item.domain === domain) ||
                        templates?.[0] ||
                        argumentsData
                      return (
                        <div
                          key={rootField.id}
                          className="shadow-5 p-5 rounded-2xl w-full max-w-[400px] relative"
                        >
                          <div className="absolute top-4 right-4 z-50">
                            <button
                              type="button"
                              className="text-destructive opacity-50 hover:opacity-100 transition-all hover:bg-destructive/10 rounded-[10px] p-1"
                              onClick={() => field.removeValue(i)}
                            >
                              <Trash2 className="w-5 h-5" />
                            </button>
                          </div>

                          <div className="flex flex-col gap-4">
                            {templates && (
                              <form.Field name={`entries[${i}].domain`}>
                                {(subField) => (
                                  <div className="space-y-2">
                                    <Text
                                      as="label"
                                      htmlFor={`${saveHintId}-${rootField.id}-domain`}
                                      variant="ui-label"
                                    >
                                      {t('experience:habitSavings.domain')}
                                    </Text>
                                    <select
                                      id={`${saveHintId}-${rootField.id}-domain`}
                                      value={subField.state.value || ''}
                                      className="min-h-11 w-full rounded-xl border bg-white px-3 text-sm"
                                      onChange={(event) => {
                                        subField.handleChange(
                                          event.target.value,
                                        )
                                        form.setFieldValue(
                                          `entries[${i}].category`,
                                          '',
                                        )
                                        form.setFieldValue(
                                          `entries[${i}].waste_type`,
                                          '',
                                        )
                                        form.setFieldValue(
                                          `entries[${i}].options`,
                                          {},
                                        )
                                      }}
                                    >
                                      {templates.map((item) => (
                                        <option
                                          key={item.domain}
                                          value={item.domain}
                                        >
                                          {t(
                                            `experience:habitSavings.domains.${item.domain}`,
                                            { defaultValue: item.domain },
                                          )}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                )}
                              </form.Field>
                            )}
                            <form.Field name={`entries[${i}].category`}>
                              {(subField) => (
                                <div className="flex flex-col gap-1">
                                  <label htmlFor={subField.name}>
                                    <Text
                                      variant="ui-label"
                                      as="div"
                                      className="text-black! mb-2"
                                    >
                                      {t('forms:selectCategory')}
                                    </Text>
                                  </label>
                                  <Combobox
                                    items={data.categoryOptions.map(
                                      (category) => ({
                                        label: category.category,
                                        value: category.category,
                                      }),
                                    )}
                                    value={subField.state.value}
                                    onChange={(v) => {
                                      subField.handleChange(v.toString())
                                      form.setFieldValue(
                                        `entries[${i}].waste_type`,
                                        '',
                                      )
                                      form.setFieldValue(
                                        `entries[${i}].options`,
                                        {},
                                      )
                                    }}
                                    placeholder="Select category"
                                  />
                                  <FieldInfo field={subField} />
                                </div>
                              )}
                            </form.Field>

                            <form.Subscribe
                              selector={(state) =>
                                state.values.entries[i]?.category
                              }
                            >
                              {(category) => {
                                const categoryProducts = data.products.filter(
                                  (product) => product.category === category,
                                )

                                return (
                                  <form.Field name={`entries[${i}].waste_type`}>
                                    {(subField) => (
                                      <div
                                        className={`${!category && 'hidden'} flex flex-col gap-1`}
                                      >
                                        <label htmlFor={subField.name}>
                                          <Text
                                            variant="ui-label"
                                            as="div"
                                            className="text-black! mb-2"
                                          >
                                            {t('households:selectWasteTypeLCA')}
                                          </Text>
                                        </label>
                                        <Combobox
                                          items={categoryProducts.map(
                                            (product) => ({
                                              label: product.name,
                                              value: product.name,
                                            }),
                                          )}
                                          value={subField.state.value}
                                          onChange={(v) =>
                                            subField.handleChange(v.toString())
                                          }
                                          placeholder={t(
                                            'households:selectWasteTypeLCAshort',
                                          )}
                                        />
                                        <FieldInfo field={subField} />
                                      </div>
                                    )}
                                  </form.Field>
                                )
                              }}
                            </form.Subscribe>

                            <form.Subscribe
                              selector={(state) =>
                                state.values.entries[i]?.category
                              }
                            >
                              {(category) => {
                                const categoryConfig =
                                  data.categoryOptions.find(
                                    (c) => c.category === category,
                                  )
                                const groups =
                                  categoryConfig?.optionGroups || []

                                return (
                                  <div className="flex flex-col gap-4">
                                    {groups.map((group) => (
                                      <form.Field
                                        name={`entries[${i}].options.${group.name}`}
                                        key={group.name}
                                      >
                                        {(subField) => {
                                          const groupOptions =
                                            categoryConfig?.options?.[
                                              group.name
                                            ] ?? []

                                          return (
                                            <div
                                              className={`${!category && 'hidden'} flex flex-col gap-1 w-full`}
                                            >
                                              <label>
                                                <Text
                                                  variant="ui-label"
                                                  as="div"
                                                  className="text-black! mb-2"
                                                >
                                                  {t(group.label)}
                                                  {group.required && (
                                                    <span className="text-red-500 ml-1">
                                                      *
                                                    </span>
                                                  )}
                                                </Text>
                                              </label>
                                              <div className="flex flex-col gap-2.5">
                                                {groupOptions.map((option) => (
                                                  <div
                                                    className="flex items-center gap-2"
                                                    key={option.name}
                                                  >
                                                    <Checkbox
                                                      id={`${group.name}-${i}-${option.name}`}
                                                      checked={
                                                        subField.state.value ===
                                                        option.name
                                                      }
                                                      onCheckedChange={() =>
                                                        subField.handleChange(
                                                          option.name,
                                                        )
                                                      }
                                                    />
                                                    <label
                                                      htmlFor={`${group.name}-${i}-${option.name}`}
                                                      className="text-sm font-medium"
                                                    >
                                                      {option.name}
                                                    </label>
                                                  </div>
                                                ))}
                                              </div>
                                              <FieldInfo field={subField} />
                                            </div>
                                          )
                                        }}
                                      </form.Field>
                                    ))}
                                  </div>
                                )
                              }}
                            </form.Subscribe>

                            <div className="flex gap-2">
                              <form.Subscribe
                                selector={(state) =>
                                  state.values.entries[i]?.waste_type
                                }
                              >
                                {(waste_type) => (
                                  <form.Field name={`entries[${i}].amount`}>
                                    {(subField) => (
                                      <div
                                        className={`${!waste_type && 'hidden'} flex flex-col gap-1 w-full`}
                                      >
                                        <label>
                                          <Text
                                            variant="ui-label"
                                            as="div"
                                            className="text-black! mb-2"
                                          >
                                            {(() => {
                                              const unit = data.products.find(
                                                (pr) => pr.name == waste_type,
                                              )?.unit
                                              const unitKey =
                                                unit === 'pieces'
                                                  ? t('forms:unit_pieces')
                                                  : unit
                                              return (
                                                t('forms:amount') +
                                                ' (' +
                                                unitKey +
                                                ')'
                                              )
                                            })()}
                                          </Text>
                                        </label>
                                        <div className="flex-1 relative w-full">
                                          <Text
                                            variant="small"
                                            className="absolute right-4 top-1/2 -translate-y-1/2 opacity-50"
                                          ></Text>
                                          <Input
                                            type="number"
                                            placeholder={t('forms:amount')}
                                            value={subField.state.value || ''}
                                            onChange={(e) =>
                                              subField.handleChange(
                                                parseFloat(e.target.value),
                                              )
                                            }
                                            step="0.1"
                                          />
                                          <FieldInfo field={subField} />
                                        </div>
                                      </div>
                                    )}
                                  </form.Field>
                                )}
                              </form.Subscribe>
                            </div>
                          </div>
                        </div>
                      )
                    }}
                  </form.Subscribe>
                ))}

                <div className="flex w-full max-w-[400px] flex-col gap-2.5">
                  <p
                    id={addProductHintId}
                    className="text-center text-sm text-gray-600"
                  >
                    {t('forms:lcaAddProductHint')}
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    aria-describedby={addProductHintId}
                    className="h-16 border-2 border-dashed hover:border-primary hover:text-primary"
                    onClick={() =>
                      field.pushValue({
                        id: Math.random().toString(36),
                        domain:
                          defaultDomain ||
                          data?.domain ||
                          templates?.[0]?.domain ||
                          '',
                        category: '',
                        waste_type: '',
                        options: {},
                        amount: 0,
                      })
                    }
                  >
                    <Plus aria-hidden="true" className="size-5" />
                    {t('forms:addItem')}
                  </Button>
                </div>
              </div>
            )
          }}
        </form.Field>

        <form.Subscribe
          selector={(state) =>
            [
              state.canSubmit,
              state.isSubmitting,
              lcaEntriesFingerprint(state.values.entries) !==
                baselineFingerprint,
            ] as const
          }
          children={([canSubmit, isSubmitting, hasChanges]) => (
            <>
              <LcaChangesReporter
                changed={hasChanges}
                onChange={onChangesChange}
              />
              {(hasChanges || allowUnchanged) && (
                <div className="mx-auto flex w-full max-w-[400px] flex-col gap-2.5">
                  <p
                    id={saveHintId}
                    className="text-center text-sm text-gray-600"
                  >
                    {t('forms:lcaSaveHint')}
                  </p>
                  <Button
                    type="submit"
                    aria-describedby={saveHintId}
                    disabled={disabled || !canSubmit || isSubmitting}
                  >
                    {isSubmitting
                      ? t('forms:savingEntries')
                      : submitLabel ||
                        (saveOnly ? t('forms:saveChanges') : t('common:save'))}
                  </Button>
                </div>
              )}
            </>
          )}
        />
      </fieldset>
    </form>
  )
}
