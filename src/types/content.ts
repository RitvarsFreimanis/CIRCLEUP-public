import type { JSONContent } from '@tiptap/react'

export type TiptapContent = JSONContent

export type LcaCategory = 'Food' | 'Electronics' | 'Textile' | 'Packaging'

export interface ContentBlock {
  id: string
  country: string
  code: string
  block_data: ContentMediaBlock
}

export interface ContentParagraph {
  p: string
  links?: Array<ContentLink>
}

export interface ContentLink {
  text: string
  url: string
}

export interface ContentImage {
  url: string
  title?: string
  alt?: string
}

export interface ContentVideo {
  url: string
  title?: string
}

export interface ContentBulletList {
  title?: string
  items: Array<string>
}

export interface ContentTitle {
  title: string
  subtitle?: string
}

export interface ContentQuizQuestion {
  question: string
  answers: Array<{ text: string; correct: boolean }>
}

export interface ContentQuiz {
  headerTitle?: string
  footerButton?: string
  questions: Array<ContentQuizQuestion>
  passingScore: number
}

export interface ContentTask {
  headerTitle?: string
  footerButton?: string
  taskName?: string
  introText?: string
  lcaDescription?: string
  steps?: Array<ContentTaskStep>
  tutorial?: boolean
}

export interface ContentTaskStep {
  description: string | TiptapContent
  videos?: Array<string>
  submission: ContentTaskStepSubmission
}

export interface ContentTaskStepSubmission {
  type: 'check' | 'image_upload' | 'text_input' | 'options' | 'text_and_image'
  buttonText?: string
  button_text?: string
  placeholder?: string
  options?: Array<{
    checkboxText?: string
    checkbox_text?: string
    value?: string
  }>
}

export interface ContentNarrativeStage {
  text1?: string
  text2?: string
  text3?: string
  textOnTop?: string
  buttonText?: string
  imageName?: string
  stage: number
}

export interface ContentNarrative {
  stages: Array<ContentNarrativeStage>
}

export interface ContentDiagnosticQuiz {
  questions: Array<ContentDiagnosticQuestion>
  infoTitle?: string
  infoSteps?: Array<string>
  infoStartButtonText?: string
}

export interface ContentDiagnosticQuestion {
  question: string
  answers: Array<{ checkbox_text: string; value: string | number }>
}

export interface GuidanceOption {
  type: 'continue' | 'choice'
  buttonText: string
  value?: string
}

export interface GuidanceSection {
  h1?: string
  p?: string
  options: Array<GuidanceOption>
}

export interface GuidancePanel {
  content: JSONContent | null
}

export interface ArticleGuidance {
  top?: GuidancePanel
  bottom?: GuidancePanel
}

export interface ContentArticle {
  headerTitle?: string
  footerButton?: string
  mediaBlocks: Array<ArticleMediaBlock> // Old format (will be deleted after migration)
  content?: TiptapContent // NEW - Tiptap JSON format
}

export interface DashboardConfig {
  tasksToComplete: Array<string>
  image: string
  imageText: string
}

export interface LcaOptionGroup {
  name: string
  label: string
  required: boolean
}

export interface LcaOption {
  name: string
  bio?: boolean
}

export interface ContentLca {
  description2?: string
  headerTitle?: string
  footerButton?: string
  description?: string
  domain: string
  categoryOptions: Array<{
    category: string
    optionGroups?: Array<LcaOptionGroup>
    options: {
      [groupName: string]: Array<LcaOption>
    }
  }>
  products: Array<{
    name: string
    category: string
    unit: 'kg' | 'l' | 'pieces'
    co2: number
    co2bio?: number
  }>
}

export interface ContentIle {
  headerTitle?: string
  footerButton?: string
  iframeUrl: string
}

export interface IleResource {
  code: string
  headerTitle?: string | null
  iframeUrl: string
  previewImagePath?: string | null
  domains?: Array<string | null> | null
}

export type ArticleMediaBlock =
  | { type: 'paragraph'; data: ContentParagraph }
  | { type: 'image'; data: ContentImage }
  | { type: 'video'; data: ContentVideo }
  | { type: 'list'; data: ContentBulletList }
  | { type: 'title'; data: ContentTitle }

export type ContentMediaBlock =
  | { type: 'article'; data: ContentArticle }
  | { type: 'quiz'; data: ContentQuiz }
  | { type: 'task'; data: ContentTask }
  | { type: 'narrative'; data: ContentNarrative }
  | { type: 'stage_diagnostic'; data: ContentDiagnosticQuiz }
  | { type: 'lca'; data: ContentLca }
  | { type: 'ile'; data: ContentIle }

export type ContentMediaBlockType = ContentMediaBlock['type']
