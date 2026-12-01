export async function checkIfLcaShouldShow(
  client: any,
  currentNode: any,
  challengeData: any,
  userCountry: string,
): Promise<boolean> {
  if (currentNode.type !== 'task') {
    return false
  }
  return true

  // const lcaContent = await findLcaContentForChallenge(
  //   client,
  //   challengeData,
  //   userCountry,
  // )
  //
  // return !!lcaContent
}

export async function checkIfCompletionLcaShouldShow(
  client: any,
  challengeData: any,
  userCountry: string,
): Promise<boolean> {
  return true
  const lcaContent = await findLcaContentForChallenge(
    client,
    challengeData,
    userCountry,
  )

  return !!lcaContent
}

export async function findLcaContentForChallenge(
  client: any,
  challengeData: any,
  userCountry: string,
): Promise<any> {
  const { category } = challengeData

  const { data, errors } = await client.models.ContentLca.list({
    filter: {
      domain: { eq: category },
      country: { eq: userCountry },
    },
    limit: 10000000,
  })

  if (errors || !data || data.length === 0) {
    return null
  }

  return data[0]
}
