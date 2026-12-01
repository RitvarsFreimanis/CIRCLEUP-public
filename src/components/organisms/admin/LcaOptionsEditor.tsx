import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { LcaOption, LcaOptionGroup } from '@/types/content'
import { Button } from '@/components/atoms/Button'
import { Checkbox } from '@/components/atoms/Checkbox'
import { Input } from '@/components/atoms/Input'
import { Text } from '@/components/atoms/Text'

interface CategoryOption {
  category: string
  optionGroups: Array<LcaOptionGroup>
  options: {
    [groupName: string]: Array<LcaOption>
  }
}

interface LcaProduct {
  name: string
  category: string
  unit: 'kg' | 'l' | 'pieces'
  co2: number
  co2bio?: number
}

interface LcaOptionsEditorProps {
  categoryOptions: Array<CategoryOption>
  onChange: (categoryOptions: Array<CategoryOption>) => void
  products: Array<LcaProduct>
  onProductsChange: (products: Array<LcaProduct>) => void
}

export function LcaOptionsEditor({
  categoryOptions,
  onChange,
  products,
  onProductsChange,
}: LcaOptionsEditorProps) {
  const [expandedCategories, setExpandedCategories] = useState<Set<number>>(
    new Set([0]),
  )

  const toggleCategory = (index: number) => {
    const newExpanded = new Set(expandedCategories)
    if (newExpanded.has(index)) {
      newExpanded.delete(index)
    } else {
      newExpanded.add(index)
    }
    setExpandedCategories(newExpanded)
  }

  const addOptionGroup = (categoryIndex: number) => {
    const newOptions = [...categoryOptions]
    newOptions[categoryIndex].optionGroups.push({
      name: '',
      label: '',
      required: true,
    })
    onChange(newOptions)
  }

  const removeOptionGroup = (categoryIndex: number, groupIndex: number) => {
    const newOptions = [...categoryOptions]
    const groupName = newOptions[categoryIndex].optionGroups[groupIndex].name
    newOptions[categoryIndex].optionGroups.splice(groupIndex, 1)
    if (groupName && newOptions[categoryIndex].options[groupName]) {
      delete newOptions[categoryIndex].options[groupName]
    }
    onChange(newOptions)
  }

  const updateOptionGroup = (
    categoryIndex: number,
    groupIndex: number,
    field: keyof LcaOptionGroup,
    value: any,
  ) => {
    const newOptions = [...categoryOptions]
    const oldName = newOptions[categoryIndex].optionGroups[groupIndex].name

    newOptions[categoryIndex].optionGroups[groupIndex] = {
      ...newOptions[categoryIndex].optionGroups[groupIndex],
      [field]: value,
    }

    if (field === 'name' && value !== oldName) {
      if (oldName && newOptions[categoryIndex].options[oldName]) {
        newOptions[categoryIndex].options[value] =
          newOptions[categoryIndex].options[oldName]
        delete newOptions[categoryIndex].options[oldName]
      } else if (!newOptions[categoryIndex].options[value]) {
        newOptions[categoryIndex].options[value] = []
      }
    }

    onChange(newOptions)
  }

  const addOption = (categoryIndex: number, groupName: string) => {
    const newOptions = [...categoryOptions]
    if (!newOptions[categoryIndex].options[groupName]) {
      newOptions[categoryIndex].options[groupName] = []
    }
    newOptions[categoryIndex].options[groupName].push({
      name: '',
      bio: undefined,
    })
    onChange(newOptions)
  }

  const removeOption = (
    categoryIndex: number,
    groupName: string,
    optionIndex: number,
  ) => {
    const newOptions = [...categoryOptions]
    newOptions[categoryIndex].options[groupName].splice(optionIndex, 1)
    onChange(newOptions)
  }

  const updateOption = (
    categoryIndex: number,
    groupName: string,
    optionIndex: number,
    field: 'name' | 'bio',
    value: any,
  ) => {
    const newOptions = [...categoryOptions]
    const option = newOptions[categoryIndex].options[groupName][optionIndex]

    if (field === 'name') {
      option.name = value
    } else if (field === 'bio') {
      option.bio = value ? true : undefined
    }

    onChange(newOptions)
  }

  const addCategory = () => {
    const newOptions = [
      ...categoryOptions,
      {
        category: '',
        optionGroups: [],
        options: {},
      },
    ]
    onChange(newOptions)
    setExpandedCategories(
      new Set([...expandedCategories, newOptions.length - 1]),
    )
  }

  const removeCategory = (categoryIndex: number) => {
    const category = categoryOptions[categoryIndex].category
    const productsInCategory = products.filter((p) => p.category === category)

    if (
      !confirm(
        `Are you sure you want to delete the "${category}" category? This will also delete ${productsInCategory.length} product(s) assigned to this category.`,
      )
    ) {
      return
    }

    const newOptions = categoryOptions.filter((_, i) => i !== categoryIndex)
    onChange(newOptions)

    const newProducts = products.filter((p) => p.category !== category)
    onProductsChange(newProducts)

    const newExpanded = new Set(expandedCategories)
    newExpanded.delete(categoryIndex)
    setExpandedCategories(newExpanded)
  }

  const updateCategoryName = (categoryIndex: number, newCategory: string) => {
    const oldCategory = categoryOptions[categoryIndex].category
    const newOptions = [...categoryOptions]
    newOptions[categoryIndex].category = newCategory
    onChange(newOptions)

    const newProducts = products.map((p) =>
      p.category === oldCategory ? { ...p, category: newCategory } : p,
    )
    onProductsChange(newProducts)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-2">
        <Text variant="small" className="font-medium text-gray-700">
          Category ({categoryOptions.length})
        </Text>
        <Button type="button" onClick={addCategory} className="w-fit">
          <Plus className="h-4 w-4 mr-1" />
          Add Category
        </Button>
      </div>

      {categoryOptions.map((category, catIndex) => {
        const productsInCategory = products.filter(
          (p) => p.category === category.category,
        ).length

        return (
          <div key={catIndex} className="border rounded-lg bg-gray-50">
            <div className="flex items-center gap-3 px-4 py-3">
              <Input
                value={category.category}
                onChange={(e) => updateCategoryName(catIndex, e.target.value)}
                placeholder="Category name"
                className="flex-1 h-9 text-sm font-medium"
              />
              <button
                onClick={() => toggleCategory(catIndex)}
                className="px-3 py-1 text-sm text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded transition-colors"
              >
                {category.optionGroups?.length || 0} groups •{' '}
                {productsInCategory} products
              </button>
              <Button
                type="button"
                variant="tertriary"

                onClick={() => removeCategory(catIndex)}
                className="text-red-600 hover:text-red-700 hover:bg-red-50 h-8 w-8 p-0"
                title="Delete category"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>

            {expandedCategories.has(catIndex) && (
              <div className="p-4 space-y-4 border-t border-gray-200">
                {category.optionGroups?.map((group, groupIndex) => {
                  const groupOptions = category.options[group.name] || []

                  return (
                    <div
                      key={groupIndex}
                      className="p-4 border rounded-lg bg-white shadow-sm"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1 grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-xs font-medium text-gray-500 block mb-1">
                              Group Name (internal)
                            </label>
                            <Input
                              value={group.name}
                              onChange={(e) =>
                                updateOptionGroup(
                                  catIndex,
                                  groupIndex,
                                  'name',
                                  e.target.value,
                                )
                              }
                              placeholder="e.g., grown"
                              className="h-9 text-sm"
                            />
                          </div>
                          <div>
                            <label className="text-xs font-medium text-gray-500 block mb-1">
                              Display Label (i18n key)
                            </label>
                            <Input
                              value={group.label}
                              onChange={(e) =>
                                updateOptionGroup(
                                  catIndex,
                                  groupIndex,
                                  'label',
                                  e.target.value,
                                )
                              }
                              placeholder="e.g., forms:grown"
                              className="h-9 text-sm"
                            />
                          </div>
                        </div>
                        <Button
                          variant="tertriary"
                          onClick={() =>
                            removeOptionGroup(catIndex, groupIndex)
                          }
                          className="h-8 w-8 p-0 ml-2 text-red-500 hover:text-red-700 hover:bg-red-50"
                          title="Remove group"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>

                      <div className="flex items-center gap-2 mb-3">
                        <Checkbox
                          checked={group.required}
                          onCheckedChange={(checked) =>
                            updateOptionGroup(
                              catIndex,
                              groupIndex,
                              'required',
                              checked,
                            )
                          }
                        />
                        <span className="text-sm text-gray-600">Required</span>
                      </div>

                      <div className="pl-4 border-l-2 border-gray-100">
                        <label className="text-xs font-medium text-gray-500 block mb-2">
                          Options
                        </label>
                        <div className="space-y-2">
                          {groupOptions.map((option, optIndex) => (
                            <div
                              key={optIndex}
                              className="flex items-center gap-2"
                            >
                              <Input
                                value={option.name}
                                onChange={(e) =>
                                  updateOption(
                                    catIndex,
                                    group.name,
                                    optIndex,
                                    'name',
                                    e.target.value,
                                  )
                                }
                                placeholder="Option name"
                                className="h-9 text-sm flex-1"
                              />
                              <div className="flex items-center gap-1">
                                <Checkbox
                                  checked={option.bio === true}
                                  onCheckedChange={(checked) =>
                                    updateOption(
                                      catIndex,
                                      group.name,
                                      optIndex,
                                      'bio',
                                      checked,
                                    )
                                  }
                                />
                                <span className="text-xs text-gray-500">
                                  Bio
                                </span>
                              </div>
                              <Button
                                variant="tertriary"
                                onClick={() =>
                                  removeOption(catIndex, group.name, optIndex)
                                }
                                className="h-8 w-8 p-0 text-gray-400 hover:text-red-500"
                              >
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            </div>
                          ))}
                          <Button
                            variant="tertriary"
                            onClick={() => addOption(catIndex, group.name)}
                            className="text-xs text-blue-500 h-8 justify-start px-0 hover:text-blue-700 hover:bg-transparent"
                          >
                            <Plus className="w-3 h-3 mr-1" /> Add Option
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                })}

                <Button
                  variant="outline"
                  onClick={() => addOptionGroup(catIndex)}
                  className="w-full border-dashed py-4 text-gray-500 hover:bg-gray-50 text-sm"
                >
                  <Plus className="w-4 h-4 mr-2" /> Add Option Group
                </Button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
