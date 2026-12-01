import { getUrl } from 'aws-amplify/storage'
import { amplifyClient } from './amplifyClient'

interface ExtractedImage {
  path: string
  url: string
  fileName: string
}

export async function extractChallengeImages(
  userId: string,
  challengeId: string,
): Promise<Array<ExtractedImage>> {
  const { data: taskProgressList, errors } =
    await amplifyClient.models.UserTaskProgress.list({
      filter: {
        userId: { eq: userId },
        challengeId: { eq: challengeId },
      },
      limit: 10000000,
    })

  if (errors || !taskProgressList) {
    console.error('Error fetching task progress:', errors)
    return []
  }

  const imagePaths: Array<string> = []

  for (const taskProgress of taskProgressList) {
    if (!taskProgress.stepSubmissions) continue

    try {
      const stepSubmissions = JSON.parse(taskProgress.stepSubmissions)

      const submissionsArray = Array.isArray(stepSubmissions)
        ? stepSubmissions
        : Object.values(stepSubmissions)

      for (const submission of submissionsArray) {
        if (
          typeof submission === 'string' &&
          submission.startsWith('userdata/')
        ) {
          imagePaths.push(submission)
        } else if (submission && typeof submission === 'object') {
          if (
            submission.imagePath &&
            typeof submission.imagePath === 'string'
          ) {
            imagePaths.push(submission.imagePath)
          }
          if (
            submission.image &&
            typeof submission.image === 'string' &&
            submission.image.startsWith('userdata/')
          ) {
            imagePaths.push(submission.image)
          }
        }
      }
    } catch (error) {
      console.error('Error parsing stepSubmissions:', error)
    }
  }

  const uniquePaths = Array.from(new Set(imagePaths))

  const extractedImages: Array<ExtractedImage> = []

  for (const path of uniquePaths) {
    try {
      const { url } = await getUrl({
        path,
        options: {
          expiresIn: 3600,
        },
      })

      const fileName = path.split('/').pop() || 'image.jpg'

      extractedImages.push({
        path,
        url: url.toString(),
        fileName,
      })
    } catch (error) {
      console.error('Error fetching image URL for path:', path, error)
    }
  }

  return extractedImages
}
