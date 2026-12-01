export interface BadgeTier {
  tierCode: string
  tierName: string
  requirement: string | number
  description: string
  image: string
}

export interface BadgeFamily {
  familyCode: string
  familyName: string
  tiers: Array<BadgeTier>
}

export const BADGE_DEFINITIONS: Array<BadgeFamily> = [
  {
    familyCode: 'DAILY_STRIKE',
    familyName: 'badgeFamily_DAILY_STRIKE',
    tiers: [
      {
        tierCode: 'DS_T1',
        tierName: 'badge_DS_T1_name',
        requirement: 5,
        description: 'badge_DS_T1_description',
        image: '/badges/DS_T1.png',
      },
      {
        tierCode: 'DS_T2',
        tierName: 'badge_DS_T2_name',
        requirement: 20,
        description: 'badge_DS_T2_description',
        image: '/badges/DS_T2.png',
      },
      {
        tierCode: 'DS_T3',
        tierName: 'badge_DS_T3_name',
        requirement: 50,
        description: 'badge_DS_T3_description',
        image: '/badges/DS_T3.png',
      },
      {
        tierCode: 'DS_T4',
        tierName: 'badge_DS_T4_name',
        requirement: 100,
        description: 'badge_DS_T4_description',
        image: '/badges/DS_T4.png',
      },
      {
        tierCode: 'DS_T5',
        tierName: 'badge_DS_T5_name',
        requirement: 500,
        description: 'badge_DS_T5_description',
        image: '/badges/DS_T5.png',
      },
      {
        tierCode: 'DS_T6',
        tierName: 'badge_DS_T6_name',
        requirement: 1000,
        description: 'badge_DS_T6_description',
        image: '/badges/DS_T6.png',
      },
    ],
  },
  {
    familyCode: 'AWARENESS_I',
    familyName: 'badgeFamily_AWARENESS_I',
    tiers: [
      {
        tierCode: 'AW1_T1',
        tierName: 'badge_AW1_T1_name',
        requirement: 10,
        description: 'badge_AW1_T1_description',
        image: '/badges/AW1_T1.png',
      },
      {
        tierCode: 'AW1_T2',
        tierName: 'badge_AW1_T2_name',
        requirement: 100,
        description: 'badge_AW1_T2_description',
        image: '/badges/AW1_T2.png',
      },
    ],
  },
  {
    familyCode: 'AWARENESS_II',
    familyName: 'badgeFamily_AWARENESS_II',
    tiers: [
      {
        tierCode: 'AW2_T1',
        tierName: 'badge_AW2_T1_name',
        requirement: 1,
        description: 'badge_AW2_T1_description',
        image: '/badges/AW2_T1.png',
      },
      {
        tierCode: 'AW2_T2',
        tierName: 'badge_AW2_T2_name',
        requirement: 2,
        description: 'badge_AW2_T2_description',
        image: '/badges/AW2_T2.png',
      },
    ],
  },
  {
    familyCode: 'SKILL_BUILDING',
    familyName: 'badgeFamily_SKILL_BUILDING',
    tiers: [
      {
        tierCode: 'SB_T1',
        tierName: 'badge_SB_T1_name',
        requirement: 'first_challenge',
        description: 'badge_SB_T1_description',
        image: '/badges/SB_T1.png',
      },
      {
        tierCode: 'SB_T2',
        tierName: 'badge_SB_T2_name',
        requirement: 'one_per_domain',
        description: 'badge_SB_T2_description',
        image: '/badges/SB_T2.png',
      },
      {
        tierCode: 'SB_T3',
        tierName: 'badge_SB_T3_name',
        requirement: 'same_habit_10x',
        description: 'badge_SB_T3_description',
        image: '/badges/SB_T3.png',
      },
    ],
  },
  {
    familyCode: 'COMMUNITY',
    familyName: 'badgeFamily_COMMUNITY',
    tiers: [
      {
        tierCode: 'COM_T1',
        tierName: 'badge_COM_T1_name',
        requirement: 'first_community_challenge',
        description: 'badge_COM_T1_description',
        image: '/badges/COM_T1.png',
      },
      {
        tierCode: 'COM_T2',
        tierName: 'badge_COM_T2_name',
        requirement: 'group_join_or_create',
        description: 'badge_COM_T2_description',
        image: '/badges/COM_T2.png',
      },
    ],
  },
  {
    familyCode: 'STORYTELLING',
    familyName: 'badgeFamily_STORYTELLING',
    tiers: [
      {
        tierCode: 'ST_T1',
        tierName: 'badge_ST_T1_name',
        requirement: 'first_story',
        description: 'badge_ST_T1_description',
        image: '/badges/ST_T1.png',
      },
      {
        tierCode: 'ST_T2',
        tierName: 'badge_ST_T2_name',
        requirement: '10_stories',
        description: 'badge_ST_T2_description',
        image: '/badges/ST_T2.png',
      },
      {
        tierCode: 'ST_T3',
        tierName: 'badge_ST_T3_name',
        requirement: '10_bookmarks_given',
        description: 'badge_ST_T3_description',
        image: '/badges/ST_T3.png',
      },
      {
        tierCode: 'ST_T4',
        tierName: 'badge_ST_T4_name',
        requirement: '10_bookmarks_received',
        description: 'badge_ST_T4_description',
        image: '/badges/ST_T4.png',
      },
    ],
  },
  {
    familyCode: 'IDENTITY',
    familyName: 'badgeFamily_IDENTITY',
    tiers: [
      {
        tierCode: 'ID_T1',
        tierName: 'badge_ID_T1_name',
        requirement: 'one_badge_per_family',
        description: 'badge_ID_T1_description',
        image: '/badges/ID_T1.png',
      },
    ],
  },
]
