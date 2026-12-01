import { createFileRoute } from '@tanstack/react-router'

import { Header } from '@/components/organisms/Header'
import { StageContent } from '@/components/organisms/StageContent'
import { SmartBin } from '@/components/organisms/SmartBin'

export const Route = createFileRoute('/_authed/profile/smartbin')({
  component: RouteComponent,
})

function RouteComponent() {
  return (
    <StageContent>
      <Header
        title="SmartBin"
        className="max-md:hidden border-x"
        arrowPositon="left"
        onArrowClick={() => window.history.back()}
      />
      <Header
        arrowPositon="left"
        onArrowClick={() => window.history.back()}
        title="SmartBin"
        noBorder
        className="md:hidden"
      />
      <StageContent.Content className="md:pt-20 md:max-w-[480px]">
        <SmartBin />
      </StageContent.Content>
    </StageContent>
  )
}
