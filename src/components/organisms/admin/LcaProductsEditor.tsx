import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { Text } from '@/components/atoms/Text'

interface LcaProduct {
  name: string
  category: string
  unit: 'kg' | 'l' | 'pieces'
  co2: number
  co2bio?: number
}

interface LcaProductsEditorProps {
  products: Array<LcaProduct>
  onChange: (products: Array<LcaProduct>) => void
  availableCategories: Array<string>
}

interface ValidationErrors {
  [rowIndex: number]: {
    name?: string
    category?: string
    unit?: string
    co2?: string
    co2bio?: string
  }
}

const VALID_UNITS: Array<'kg' | 'l' | 'pieces'> = ['kg', 'l', 'pieces']

export function LcaProductsEditor({
  products,
  onChange,
  availableCategories,
}: LcaProductsEditorProps) {
  const [errors, setErrors] = useState<ValidationErrors>({})

  const validateProduct = (product: LcaProduct, index: number): boolean => {
    const rowErrors: ValidationErrors[number] = {}
    let isValid = true

    if (!product.name || product.name.trim() === '') {
      rowErrors.name = 'Name is required'
      isValid = false
    }

    if (!product.category || !availableCategories.includes(product.category)) {
      rowErrors.category = 'Category is required'
      isValid = false
    }

    if (!product.unit || !VALID_UNITS.includes(product.unit)) {
      rowErrors.unit = 'Must be kg, l, or pieces'
      isValid = false
    }

    if (
      product.co2 === undefined ||
      product.co2 === null ||
      isNaN(product.co2)
    ) {
      rowErrors.co2 = 'CO2 is required'
      isValid = false
    } else if (product.co2 < 0) {
      rowErrors.co2 = 'Must be positive'
      isValid = false
    }

    if (product.co2bio !== undefined && product.co2bio !== null) {
      if (isNaN(product.co2bio)) {
        rowErrors.co2bio = 'Must be a number'
        isValid = false
      } else if (product.co2bio < 0) {
        rowErrors.co2bio = 'Must be positive'
        isValid = false
      }
    }

    setErrors((prev) => {
      const newErrors = { ...prev }
      if (isValid) {
        delete newErrors[index]
      } else {
        newErrors[index] = rowErrors
      }
      return newErrors
    })

    return isValid
  }

  const addProduct = () => {
    const newProducts = [
      ...products,
      {
        name: '',
        category: availableCategories[0] || '',
        unit: 'kg' as const,
        co2: 0,
        co2bio: undefined,
      },
    ]
    onChange(newProducts)
  }

  const removeProduct = (index: number) => {
    const newProducts = products.filter((_, i) => i !== index)
    onChange(newProducts)

    setErrors((prev) => {
      const newErrors = { ...prev }
      delete newErrors[index]
      const reindexedErrors: ValidationErrors = {}
      Object.keys(newErrors).forEach((key) => {
        const oldIndex = parseInt(key)
        if (oldIndex > index) {
          reindexedErrors[oldIndex - 1] = newErrors[oldIndex]
        } else {
          reindexedErrors[oldIndex] = newErrors[oldIndex]
        }
      })
      return reindexedErrors
    })
  }

  const updateProduct = (
    index: number,
    field: keyof LcaProduct,
    value: string | number,
  ) => {
    const newProducts = [...products]
    const product = { ...newProducts[index] }

    if (field === 'co2' || field === 'co2bio') {
      const numValue = value === '' ? 0 : parseFloat(value as string)
      product[field] = isNaN(numValue) ? 0 : numValue
    } else if (field === 'unit') {
      product[field] = value as 'kg' | 'l' | 'pieces'
    } else {
      product[field] = value as string
    }

    newProducts[index] = product
    onChange(newProducts)
    validateProduct(product, index)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Text variant="small" className="font-medium text-gray-700">
          Products ({products.length})
        </Text>
        <Button type="button" onClick={addProduct} >
          <Plus className="h-4 w-4 mr-1" />
          Add Product
        </Button>
      </div>

      {products.length === 0 ? (
        <div className="border border-dashed border-gray-300 rounded-lg p-8 text-center">
          <Text variant="small" className="text-gray-500">
            No products added yet. Click "Add Product" to get started.
          </Text>
        </div>
      ) : (
        <div className="border border-gray-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-3 py-2 text-left font-medium text-gray-700 w-[25%]">
                    Name
                  </th>
                  <th className="px-3 py-2 text-left font-medium text-gray-700 w-[20%]">
                    Category
                  </th>
                  <th className="px-3 py-2 text-left font-medium text-gray-700 w-[12%]">
                    Unit
                  </th>
                  <th className="px-3 py-2 text-left font-medium text-gray-700 w-[12%]">
                    CO2
                  </th>
                  <th className="px-3 py-2 text-left font-medium text-gray-700 w-[12%]">
                    CO2 Bio
                  </th>
                  <th className="px-3 py-2 w-[12%]"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {products.map((product, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    <td className="px-3 py-2">
                      <div className="space-y-1">
                        <Input
                          type="text"
                          value={product.name}
                          onChange={(e) =>
                            updateProduct(index, 'name', e.target.value)
                          }
                          className={`text-sm ${errors[index]?.name ? 'border-red-500' : ''
                            }`}
                          placeholder="Product name"
                        />
                        {errors[index]?.name && (
                          <Text variant="small" className="text-red-600">
                            {errors[index].name}
                          </Text>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="space-y-1">
                        <select
                          value={product.category}
                          onChange={(e) =>
                            updateProduct(index, 'category', e.target.value)
                          }
                          className={`w-full p-2 text-sm border rounded-md ${errors[index]?.category
                            ? 'border-red-500'
                            : 'border-gray-300'
                            }`}
                        >
                          <option value="">Select category</option>
                          {availableCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat || '(unnamed)'}
                            </option>
                          ))}
                        </select>
                        {errors[index]?.category && (
                          <Text variant="small" className="text-red-600">
                            {errors[index].category}
                          </Text>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="space-y-1">
                        <select
                          value={product.unit}
                          onChange={(e) =>
                            updateProduct(
                              index,
                              'unit',
                              e.target.value as 'kg' | 'l' | 'pieces',
                            )
                          }
                          className={`w-full p-2 text-sm border rounded-md ${errors[index]?.unit
                            ? 'border-red-500'
                            : 'border-gray-300'
                            }`}
                        >
                          {VALID_UNITS.map((unit) => (
                            <option key={unit} value={unit}>
                              {unit}
                            </option>
                          ))}
                        </select>
                        {errors[index]?.unit && (
                          <Text variant="small" className="text-red-600">
                            {errors[index].unit}
                          </Text>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="space-y-1">
                        <Input
                          type="number"
                          step="0.01"
                          value={product.co2}
                          onChange={(e) =>
                            updateProduct(index, 'co2', e.target.value)
                          }
                          className={`text-sm ${errors[index]?.co2 ? 'border-red-500' : ''
                            }`}
                          placeholder="0.00"
                        />
                        {errors[index]?.co2 && (
                          <Text variant="small" className="text-red-600">
                            {errors[index].co2}
                          </Text>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="space-y-1">
                        <Input
                          type="number"
                          step="0.01"
                          value={product.co2bio ?? ''}
                          onChange={(e) =>
                            updateProduct(
                              index,
                              'co2bio',
                              e.target.value === '' ? '' : e.target.value,
                            )
                          }
                          className={`text-sm ${errors[index]?.co2bio ? 'border-red-500' : ''
                            }`}
                          placeholder="Optional"
                        />
                        {errors[index]?.co2bio && (
                          <Text variant="small" className="text-red-600">
                            {errors[index].co2bio}
                          </Text>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-center">
                      <Button
                        type="button"
                        variant="tertriary"

                        onClick={() => removeProduct(index)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {Object.keys(errors).length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-md p-3">
          <Text variant="small" className="text-red-800 font-medium">
            There are validation errors in {Object.keys(errors).length} product
            {Object.keys(errors).length === 1 ? '' : 's'}. Please fix them
            before saving.
          </Text>
        </div>
      )}
    </div>
  )
}
