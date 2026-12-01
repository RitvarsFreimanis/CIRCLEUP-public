declare module '*.svg?react' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-imports
  import * as React from 'react'

  const Component: React.FunctionComponent<
    React.ComponentProps<'svg'> & { title?: string }
  >
  export default Component
}

declare module '*.svg' {
  const src: string
  export default src
}
