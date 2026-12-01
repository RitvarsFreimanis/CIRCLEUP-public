import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { generateClient } from 'aws-amplify/data'
import type { Schema } from '../../../amplify/data/resource'
import { Text } from '@/components/atoms/Text'

const client = generateClient<Schema>()

type AppLanguage = 'EN' | 'LV' | 'DE' | 'NO'

const languageMap: Record<AppLanguage, string> = {
    EN: 'en',
    LV: 'lv',
    DE: 'de',
    NO: 'no',
}

function getTargetLanguage(i18nLanguage: string | undefined): string {
    const baseLanguage = i18nLanguage?.split('-')[0]?.toUpperCase()

    if (
        baseLanguage === 'EN' ||
        baseLanguage === 'LV' ||
        baseLanguage === 'DE' ||
        baseLanguage === 'NO'
    ) {
        return languageMap[baseLanguage]
    }

    return 'en'
}

interface TranslateTextProps {
    text: string | null | undefined
    className?: string
}

export function TranslateText({ text, className }: TranslateTextProps) {
    const { i18n, t } = useTranslation(['common'])

    const [translatedText, setTranslatedText] = useState<string | null>(null)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)
    const [showOriginal, setShowOriginal] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [hasError, setHasError] = useState(false)

    const trimmedText = text?.trim()

    if (!trimmedText) return null

    const sourceText: string = trimmedText

    const i18nLanguage = i18n.resolvedLanguage || i18n.language
    const targetLanguage = getTargetLanguage(i18nLanguage)

    async function handleTranslate() {
        if (translatedText) {
            setShowOriginal(false)
            return
        }

        setIsLoading(true)
        setHasError(false)
        setErrorMessage(null)

        try {
            console.log('TRANSLATE REQUEST', {
                originalI18nLanguage: i18n.language,
                resolvedI18nLanguage: i18n.resolvedLanguage,
                usedI18nLanguage: i18nLanguage,
                targetLanguage,
                sourceTextPreview: sourceText.slice(0, 120),
            })

            const result = await client.queries.translateText({
                text: sourceText,
                targetLanguage,
            })

            console.log('TRANSLATE RESULT', result)

            if (result.errors?.length || !result.data?.success) {
                const message =
                    result.data?.error ||
                    result.errors?.map((error) => error.message).join(', ') ||
                    'Translation failed'

                console.error('TRANSLATE FAILED', {
                    message,
                    graphqlErrors: result.errors,
                    backendError: result.data?.error,
                    fullData: result.data,
                })

                throw new Error(message)
            }

            console.log('TRANSLATE SUCCESS', {
                detectedSourceLanguage: result.data.sourceLanguage,
                targetLanguage: result.data.targetLanguage,
                translatedTextPreview: result.data.translatedText?.slice(0, 120),
            })

            setTranslatedText(result.data.translatedText ?? '')
            setShowOriginal(false)
        } catch (error) {
            const message =
                error instanceof Error ? error.message : 'Translation failed'

            console.error('TRANSLATE CATCH ERROR', error)

            setErrorMessage(message)
            setHasError(true)
        } finally {
            setIsLoading(false)
        }
    }

    const visibleText =
        translatedText && !showOriginal ? translatedText : sourceText

    return (
        <div className={className}>
            <Text>{visibleText}</Text>

            <div className="mt-2 flex items-center gap-2">
                <button
                    type="button"
                    onClick={handleTranslate}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-black/10 shadow-sm text-xs font-medium text-gray-700 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                    <span aria-hidden="true">🌐</span>
                    {isLoading
                        ? t('translation.translating')
                        : t('translation.translate')}
                </button>

                {translatedText && (
                    <button
                        type="button"
                        onClick={() => setShowOriginal(!showOriginal)}
                        className="px-3 py-1.5 rounded-full bg-white border border-black/10 shadow-sm text-xs font-medium text-gray-700"
                    >
                        {showOriginal
                            ? t('translation.showTranslation')
                            : t('translation.showOriginal')}
                    </button>
                )}
            </div>

            {translatedText && !showOriginal && (
                <Text className="mt-1 text-xs opacity-60">
                    {t('translation.automaticTranslation', 'Automatic translation')}
                </Text>
            )}

            {hasError && (
                <Text className="mt-1 text-xs text-red-500">
                    {t('translation.failed', 'Translation failed')}
                </Text>
            )}
        </div>
    )
}