import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'

import type { Schema } from 'amplify/data/resource'

import { Dialog, DialogContent } from '@/components/atoms/Dialog'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { FeedPost, StoryImages } from '@/components/organisms/FeedPost'
import { useStories } from '@/hooks/useStories'

type Story = Schema['Story']['type']

export const Route = createFileRoute('/_authed/profile/view/$id/stories')({
  component: RouteComponent,
})

function RouteComponent() {
  const { id } = Route.useParams()
  const [selectedStory, setSelectedStory] = useState<Story | undefined>(
    undefined,
  )
  const [dialogOpen, setDialogOpen] = useState(false)

  const { data: stories, isLoading } = useStories({
    filter: {
      owner: id,
    },
  })

  return (
    <div className="w-full bg-white pb-8">
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="p-0 rounded-lg pb-4">
          <div className="rounded-lg overflow-hidden">
            <FeedPost story={selectedStory} hideHeader />
          </div>
        </DialogContent>
      </Dialog>
      <div className="md:px-12">
        {!isLoading ? (
          stories.length > 0 ? (
            <div className="grid grid-cols-2 gap-1">
              {stories.map((story) => (
                <button
                  key={story.id}
                  onClick={() => {
                    setSelectedStory(story)
                    setDialogOpen(true)
                  }}
                  className="cursor-pointer w-full aspect-square md:rounded-lg overflow-hidden"
                >
                  <StoryImages
                    imageNames={story.imageNames}
                    id={story.id}
                    title={story.title}
                  />
                </button>
              ))}
            </div>
          ) : (
            <div className="flex justify-center">
              <Text>No posts found</Text>
            </div>
          )
        ) : (
          <div className="flex justify-center">
            <LoadingSpinner />
          </div>
        )}
      </div>
    </div>
  )
}
