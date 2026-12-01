import * as CollapsiblePrimitive from '@radix-ui/react-collapsible'
import PlusIcon from '@/assets/icons/plus.svg?react'

function Collapsible({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.Root>) {
  return <CollapsiblePrimitive.Root data-slot="collapsible" {...props} />
}

function CollapsibleTrigger({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleTrigger>) {
  return (
    <CollapsiblePrimitive.CollapsibleTrigger
      data-slot="collapsible-trigger"
      className="border rounded-[10px] py-4 px-3.5 w-full relative data-[state=open]:border-b-transparent data-[state=open]:rounded-b-none"
      {...props}
    >
      <PlusIcon className="size-[18px] absolute left-3.5 top-1/2 -translate-y-1/2 " />
      {props.children}
    </CollapsiblePrimitive.CollapsibleTrigger>
  )
}

function CollapsibleContent({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleContent>) {
  return (
    <CollapsiblePrimitive.CollapsibleContent
      data-slot="collapsible-content"
      className="border border-t-transparent rounded-b-[10px] py-4 px-3.5 relative"
      {...props}
    >
      <div className="bg-border h-px w-[90%] absolute top-0 left-1/2 -translate-x-1/2" />
      {props.children}
    </CollapsiblePrimitive.CollapsibleContent>
  )
}

export { Collapsible, CollapsibleContent, CollapsibleTrigger }
