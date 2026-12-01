export interface BadgeTier {
  tierCode: string
  tierName: string
  requirement: string | number
  description: string
}

export interface BadgeFamily {
  familyCode: string
  familyName: string
  tiers: Array<BadgeTier>
  checkFunction: string
}

export const BADGE_DEFINITIONS: Array<BadgeFamily> = [
  {
    familyCode: 'DAILY_STRIKE',
    familyName: 'Daily Strike',
    tiers: [
      {
        tierCode: 'DS_T1',
        tierName: 'First Loop',
        requirement: 5,
        description: '5 consecutive days',
      },
      {
        tierCode: 'DS_T2',
        tierName: 'Closing the Loop',
        requirement: 20,
        description: '20 consecutive days',
      },
      {
        tierCode: 'DS_T3',
        tierName: 'Circular Mindset',
        requirement: 50,
        description: '50 consecutive days',
      },
      {
        tierCode: 'DS_T4',
        tierName: 'Waste-Free Commitment',
        requirement: 100,
        description: '100 consecutive days',
      },
      {
        tierCode: 'DS_T5',
        tierName: 'Zero-Waste Champion',
        requirement: 500,
        description: '500 consecutive days',
      },
      {
        tierCode: 'DS_T6',
        tierName: 'Circular Economy Leader',
        requirement: 1000,
        description: '1000 consecutive days',
      },
      {
        tierCode: 'DS_T7',
        tierName: 'Circular Habit Master',
        requirement: 5000,
        description: '5000 consecutive days',
      },
    ],
    checkFunction: 'checkDailyStrike',
  },
  {
    familyCode: 'AWARENESS_I',
    familyName: 'Awareness Badge',
    tiers: [
      {
        tierCode: 'AW1_T1',
        tierName: 'Impact Aware - First Milestone',
        requirement: 10,
        description: '10kg CO₂ avoided',
      },
      {
        tierCode: 'AW1_T2',
        tierName: 'Impact Aware - Visible Impact',
        requirement: 100,
        description: '100kg CO₂ avoided',
      },
    ],
    checkFunction: 'checkAwarenessI',
  },
  {
    familyCode: 'AWARENESS_II',
    familyName: 'Awareness Badge',
    tiers: [
      {
        tierCode: 'AW2_T1',
        tierName: 'Mental Model - First Milestone',
        requirement: 1,
        description: 'Complete Mental Model task 1x',
      },
      {
        tierCode: 'AW2_T2',
        tierName: 'Mental Model - Circular Mindset',
        requirement: 2,
        description: 'Complete Mental Model task 2x',
      },
    ],
    checkFunction: 'checkAwarenessII',
  },
  {
    familyCode: 'SKILL_BUILDING',
    familyName: 'Skill Building Badge',
    tiers: [
      {
        tierCode: 'SB_T1',
        tierName: 'First Circular Step',
        requirement: 'first_challenge',
        description: 'Complete first Individual Challenge',
      },
      {
        tierCode: 'SB_T2',
        tierName: 'Domain Explorer',
        requirement: 'one_per_domain',
        description:
          'One challenge per domain (Food, Packaging, Textiles, Electronics)',
      },
      {
        tierCode: 'SB_T3',
        tierName: 'Circular Routine Builder',
        requirement: 'same_habit_10x',
        description: 'Same habit completed 10 times',
      },
    ],
    checkFunction: 'checkSkillBuilding',
  },
  {
    familyCode: 'COMMUNITY',
    familyName: 'Community Badge',
    tiers: [
      {
        tierCode: 'COM_T1',
        tierName: 'Community Catalyst',
        requirement: 'first_community_challenge',
        description: 'Complete first Community Challenge',
      },
      {
        tierCode: 'COM_T2',
        tierName: 'Community Member',
        requirement: 'group_join_or_create',
        description: 'Join or create a Group',
      },
    ],
    checkFunction: 'checkCommunity',
  },
  {
    familyCode: 'STORYTELLING',
    familyName: 'Storytelling Badge',
    tiers: [
      {
        tierCode: 'ST_T1',
        tierName: 'Storyteller - First Milestone',
        requirement: 'first_story',
        description: 'Publish first Circular Story',
      },
      {
        tierCode: 'ST_T2',
        tierName: 'Storyteller - Circular Mindset',
        requirement: '10_stories',
        description: 'Publish 10 Circular Stories',
      },
      {
        tierCode: 'ST_T3',
        tierName: 'Conversation Starter',
        requirement: '10_bookmarks_given',
        description: "Give 10 bookmarks to other users' stories",
      },
      {
        tierCode: 'ST_T4',
        tierName: 'Neighbourhood Influencer',
        requirement: '10_bookmarks_received',
        description: 'Receive 10 bookmarks on posted stories',
      },
    ],
    checkFunction: 'checkStorytelling',
  },
  {
    familyCode: 'IDENTITY',
    familyName: 'Identity Badge',
    tiers: [
      {
        tierCode: 'ID_T1',
        tierName: 'Circular Citizen',
        requirement: 'one_badge_per_family',
        description:
          'Earn one badge from each family: Awareness, Skill Building, Community, Storytelling',
      },
    ],
    checkFunction: 'checkIdentity',
  },
]
