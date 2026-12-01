import type { Schema } from '../../data/resource'
import {
    TranslateClient,
    TranslateTextCommand,
} from '@aws-sdk/client-translate'
import {
    ComprehendClient,
    DetectDominantLanguageCommand,
} from '@aws-sdk/client-comprehend'

const translateClient = new TranslateClient({ region: 'eu-central-1' })
const comprehendClient = new ComprehendClient({ region: 'eu-central-1' })

type Handler = Schema['translateText']['functionHandler']

export const handler: Handler = async (event) => {
    try {
        const { text, targetLanguage } = event.arguments

        if (!text || !targetLanguage) {
            return {
                success: false,
                error: 'Missing text or targetLanguage',
            }
        }

        console.log('TRANSLATE REQUEST', {
            textPreview: text.slice(0, 120),
            textLength: text.length,
            targetLanguage,
        })

        const languageResult = await comprehendClient.send(
            new DetectDominantLanguageCommand({
                Text: text,
            }),
        )

        const detectedLanguage =
            languageResult.Languages?.sort(
                (a, b) => (b.Score ?? 0) - (a.Score ?? 0),
            )[0]?.LanguageCode

        console.log('LANGUAGE DETECTION RESULT', {
            languages: languageResult.Languages,
            detectedLanguage,
            targetLanguage,
        })

        if (!detectedLanguage) {
            return {
                success: false,
                error: 'Could not detect source language',
            }
        }

        if (detectedLanguage === targetLanguage) {
            return {
                success: true,
                translatedText: text,
                sourceLanguage: detectedLanguage,
                targetLanguage,
            }
        }

        const result = await translateClient.send(
            new TranslateTextCommand({
                Text: text,
                SourceLanguageCode: detectedLanguage,
                TargetLanguageCode: targetLanguage,
            }),
        )

        console.log('TRANSLATE SUCCESS', {
            sourceLanguage: detectedLanguage,
            targetLanguage: result.TargetLanguageCode ?? targetLanguage,
            translatedPreview: result.TranslatedText?.slice(0, 120),
        })

        return {
            success: true,
            translatedText: result.TranslatedText ?? '',
            sourceLanguage: detectedLanguage,
            targetLanguage: result.TargetLanguageCode ?? targetLanguage,
        }
    } catch (error) {
        console.error('Translation error:', error)

        return {
            success: false,
            error:
                error instanceof Error
                    ? `${error.name}: ${error.message}`
                    : JSON.stringify(error),
        }
    }
}