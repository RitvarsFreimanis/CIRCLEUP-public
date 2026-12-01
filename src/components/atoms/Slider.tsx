import * as React from 'react'
import * as SliderPrimitive from '@radix-ui/react-slider'
import { motion } from 'framer-motion'
import { cn } from '@/utils/utils'

function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  ...props
}: React.ComponentProps<typeof SliderPrimitive.Root>) {
  const _values = React.useMemo(
    () =>
      Array.isArray(value)
        ? value
        : Array.isArray(defaultValue)
          ? defaultValue
          : [min, max],
    [value, defaultValue, min, max],
  )

  return (
    <SliderPrimitive.Root
      data-slot="slider"
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      className={cn(
        'relative cursor-pointer flex w-full touch-none items-center select-none data-disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        className="bg-white relative grow overflow-hidden rounded-full h-3 w-full"
      >
        <SliderPrimitive.Range
          data-slot="slider-range"
          className="bg-accent absolute h-full"
        />
      </SliderPrimitive.Track>

      {Array.from({ length: _values.length }, (_, index) => (
        <SliderPrimitive.Thumb asChild key={index}>
          <motion.div
            data-slot="slider-thumb"
            className="block size-5 shrink-0 rounded-full border bg-border shadow-1 outline-none disabled:pointer-events-none disabled:opacity-50"
            whileTap={{ scale: 1.1 }}
            transition={{
              type: 'spring',
              mass: 1,
              stiffness: 100,
              damping: 15,
            }}
          />
        </SliderPrimitive.Thumb>
      ))}
    </SliderPrimitive.Root>
  )
}

export { Slider }
