import type { CookieConsentConfig } from 'vanilla-cookieconsent'

type TranslationConfig = NonNullable<
  CookieConsentConfig['language']
>['translations']

export const translations: TranslationConfig = {
  en: {
    consentModal: {
      title: 'We use cookies',
      description:
        'We use cookies to enhance your browsing experience, remember your preferences, and provide personalized content. You can manage your preferences or accept all cookies.',
      acceptAllBtn: 'Accept all',
      acceptNecessaryBtn: 'Reject all',
      showPreferencesBtn: 'Manage preferences',
    },
    preferencesModal: {
      title: 'Cookie Preferences',
      acceptAllBtn: 'Accept all',
      acceptNecessaryBtn: 'Reject all',
      savePreferencesBtn: 'Save preferences',
      closeIconLabel: 'Close',
      sections: [
        {
          title: 'Cookie Usage',
          description:
            'We use cookies to ensure the basic functionalities of the website and to enhance your online experience. You can choose to opt in or out of each category whenever you want.',
        },
        {
          title: 'Strictly Necessary Cookies',
          description:
            'These cookies are essential for the website to function properly. They enable core features like authentication, security, and session management. Without these cookies, the website cannot work correctly.',
          linkedCategory: 'necessary',
          cookieTable: {
            headers: {
              name: 'Name',
              description: 'Description',
              duration: 'Duration',
            },
            body: [
              {
                name: 'cc_cookie',
                description: 'Stores your cookie consent preferences',
                duration: '6 months',
              },
            ],
          },
        },
        {
          title: 'Functional Cookies',
          description:
            'These cookies remember your preferences like language selection and country settings to provide a more personalized experience.',
          linkedCategory: 'functional',
          cookieTable: {
            headers: {
              name: 'Name',
              description: 'Description',
              duration: 'Duration',
            },
            body: [
              {
                name: 'selectedCountry',
                description: 'Stores your selected country/language preference',
                duration: 'Persistent',
              },
              {
                name: 'i18nextLng',
                description:
                  'Stores your language preference for the interface',
                duration: 'Persistent',
              },
            ],
          },
        },
        {
          title: 'Analytics Cookies',
          description:
            'These cookies help us understand how visitors interact with our website by collecting and reporting information anonymously. This helps us improve our services.',
          linkedCategory: 'analytics',
        },
        {
          title: 'More Information',
          description:
            'For any questions about our cookie policy, please <a href="/privacy-policy">read our privacy policy</a>.',
        },
      ],
    },
  },
  de: {
    consentModal: {
      title: 'Wir verwenden Cookies',
      description:
        'Wir verwenden Cookies, um Ihr Surferlebnis zu verbessern, Ihre Einstellungen zu speichern und personalisierte Inhalte bereitzustellen. Sie können Ihre Einstellungen verwalten oder alle Cookies akzeptieren.',
      acceptAllBtn: 'Alle akzeptieren',
      acceptNecessaryBtn: 'Alle ablehnen',
      showPreferencesBtn: 'Einstellungen verwalten',
    },
    preferencesModal: {
      title: 'Cookie-Einstellungen',
      acceptAllBtn: 'Alle akzeptieren',
      acceptNecessaryBtn: 'Alle ablehnen',
      savePreferencesBtn: 'Einstellungen speichern',
      closeIconLabel: 'Schließen',
      sections: [
        {
          title: 'Cookie-Nutzung',
          description:
            'Wir verwenden Cookies, um die grundlegenden Funktionen der Website zu gewährleisten und Ihr Online-Erlebnis zu verbessern. Sie können jederzeit für jede Kategorie ein- oder aussteigen.',
        },
        {
          title: 'Unbedingt erforderliche Cookies',
          description:
            'Diese Cookies sind für das ordnungsgemäße Funktionieren der Website unerlässlich. Sie ermöglichen Kernfunktionen wie Authentifizierung, Sicherheit und Sitzungsverwaltung. Ohne diese Cookies kann die Website nicht richtig funktionieren.',
          linkedCategory: 'necessary',
          cookieTable: {
            headers: {
              name: 'Name',
              description: 'Beschreibung',
              duration: 'Dauer',
            },
            body: [
              {
                name: 'cc_cookie',
                description: 'Speichert Ihre Cookie-Einstellungen',
                duration: '6 Monate',
              },
            ],
          },
        },
        {
          title: 'Funktionale Cookies',
          description:
            'Diese Cookies speichern Ihre Einstellungen wie Sprachauswahl und Ländereinstellungen, um ein personalisiertes Erlebnis zu bieten.',
          linkedCategory: 'functional',
          cookieTable: {
            headers: {
              name: 'Name',
              description: 'Beschreibung',
              duration: 'Dauer',
            },
            body: [
              {
                name: 'selectedCountry',
                description:
                  'Speichert Ihre ausgewählte Land-/Spracheinstellung',
                duration: 'Dauerhaft',
              },
              {
                name: 'i18nextLng',
                description:
                  'Speichert Ihre Spracheinstellung für die Benutzeroberfläche',
                duration: 'Dauerhaft',
              },
            ],
          },
        },
        {
          title: 'Analyse-Cookies',
          description:
            'Diese Cookies helfen uns zu verstehen, wie Besucher mit unserer Website interagieren, indem sie Informationen anonym sammeln und melden. Dies hilft uns, unsere Dienste zu verbessern.',
          linkedCategory: 'analytics',
        },
        {
          title: 'Weitere Informationen',
          description:
            'Bei Fragen zu unserer Cookie-Richtlinie lesen Sie bitte unsere <a href="/privacy-policy">Datenschutzerklärung</a>.',
        },
      ],
    },
  },
  no: {
    consentModal: {
      title: 'Vi bruker informasjonskapsler',
      description:
        'Vi bruker informasjonskapsler for å forbedre nettleseropplevelsen din, huske innstillingene dine og gi tilpasset innhold. Du kan administrere innstillingene eller godta alle informasjonskapsler.',
      acceptAllBtn: 'Godta alle',
      acceptNecessaryBtn: 'Avvis alle',
      showPreferencesBtn: 'Administrer innstillinger',
    },
    preferencesModal: {
      title: 'Innstillinger for informasjonskapsler',
      acceptAllBtn: 'Godta alle',
      acceptNecessaryBtn: 'Avvis alle',
      savePreferencesBtn: 'Lagre innstillinger',
      closeIconLabel: 'Lukk',
      sections: [
        {
          title: 'Bruk av informasjonskapsler',
          description:
            'Vi bruker informasjonskapsler for å sikre grunnleggende funksjonalitet på nettstedet og forbedre din nettopplevelse. Du kan velge å delta eller ikke delta i hver kategori når som helst.',
        },
        {
          title: 'Nødvendige informasjonskapsler',
          description:
            'Disse informasjonskapslene er nødvendige for at nettstedet skal fungere riktig. De muliggjør kjernefunksjoner som autentisering, sikkerhet og økthåndtering. Uten disse informasjonskapslene kan ikke nettstedet fungere korrekt.',
          linkedCategory: 'necessary',
          cookieTable: {
            headers: {
              name: 'Navn',
              description: 'Beskrivelse',
              duration: 'Varighet',
            },
            body: [
              {
                name: 'cc_cookie',
                description:
                  'Lagrer dine innstillinger for informasjonskapsler',
                duration: '6 måneder',
              },
            ],
          },
        },
        {
          title: 'Funksjonelle informasjonskapsler',
          description:
            'Disse informasjonskapslene husker innstillingene dine som språkvalg og landinnstillinger for å gi en mer tilpasset opplevelse.',
          linkedCategory: 'functional',
          cookieTable: {
            headers: {
              name: 'Navn',
              description: 'Beskrivelse',
              duration: 'Varighet',
            },
            body: [
              {
                name: 'selectedCountry',
                description: 'Lagrer ditt valgte land/språkpreferanse',
                duration: 'Permanent',
              },
              {
                name: 'i18nextLng',
                description: 'Lagrer din språkpreferanse for grensesnittet',
                duration: 'Permanent',
              },
            ],
          },
        },
        {
          title: 'Analyseinformasjonskapsler',
          description:
            'Disse informasjonskapslene hjelper oss å forstå hvordan besøkende samhandler med nettstedet vårt ved å samle inn og rapportere informasjon anonymt. Dette hjelper oss å forbedre tjenestene våre.',
          linkedCategory: 'analytics',
        },
        {
          title: 'Mer informasjon',
          description:
            'For spørsmål om vår informasjonskapselretningslinje, vennligst <a href="/privacy-policy">les vår personvernerklæring</a>.',
        },
      ],
    },
  },
  lv: {
    consentModal: {
      title: 'Mēs izmantojam sīkdatnes',
      description:
        'Mēs izmantojam sīkdatnes, lai uzlabotu jūsu pārlūkošanas pieredzi, atcerētos jūsu preferences un sniegtu personalizētu saturu. Varat pārvaldīt savas preferences vai pieņemt visas sīkdatnes.',
      acceptAllBtn: 'Pieņemt visas',
      acceptNecessaryBtn: 'Noraidīt visas',
      showPreferencesBtn: 'Pārvaldīt iestatījumus',
    },
    preferencesModal: {
      title: 'Sīkdatņu iestatījumi',
      acceptAllBtn: 'Pieņemt visas',
      acceptNecessaryBtn: 'Noraidīt visas',
      savePreferencesBtn: 'Saglabāt iestatījumus',
      closeIconLabel: 'Aizvērt',
      sections: [
        {
          title: 'Sīkdatņu lietošana',
          description:
            'Mēs izmantojam sīkdatnes, lai nodrošinātu vietnes pamatfunkcionalitāti un uzlabotu jūsu tiešsaistes pieredzi. Varat izvēlēties piedalīties vai nepiedalīties katrā kategorijā jebkurā laikā.',
        },
        {
          title: 'Obligātās sīkdatnes',
          description:
            'Šīs sīkdatnes ir nepieciešamas vietnes pareizai darbībai. Tās nodrošina pamatfunkcijas, piemēram, autentifikāciju, drošību un sesiju pārvaldību. Bez šīm sīkdatnēm vietne nevar pareizi darboties.',
          linkedCategory: 'necessary',
          cookieTable: {
            headers: {
              name: 'Nosaukums',
              description: 'Apraksts',
              duration: 'Ilgums',
            },
            body: [
              {
                name: 'cc_cookie',
                description: 'Saglabā jūsu sīkdatņu iestatījumus',
                duration: '6 mēneši',
              },
            ],
          },
        },
        {
          title: 'Funkcionālās sīkdatnes',
          description:
            'Šīs sīkdatnes atceras jūsu iestatījumus, piemēram, valodas izvēli un valsts iestatījumus, lai sniegtu personalizētāku pieredzi.',
          linkedCategory: 'functional',
          cookieTable: {
            headers: {
              name: 'Nosaukums',
              description: 'Apraksts',
              duration: 'Ilgums',
            },
            body: [
              {
                name: 'selectedCountry',
                description: 'Saglabā jūsu izvēlēto valsti/valodas preferenci',
                duration: 'Pastāvīgs',
              },
              {
                name: 'i18nextLng',
                description: 'Saglabā jūsu valodas preferenci saskarnei',
                duration: 'Pastāvīgs',
              },
            ],
          },
        },
        {
          title: 'Analītiskās sīkdatnes',
          description:
            'Šīs sīkdatnes mums palīdz saprast, kā apmeklētāji mijiedarbojas ar mūsu vietni, anonīmi vācot un ziņojot informāciju. Tas mums palīdz uzlabot mūsu pakalpojumus.',
          linkedCategory: 'analytics',
        },
        {
          title: 'Vairāk informācijas',
          description:
            'Ja jums ir jautājumi par mūsu sīkdatņu politiku, lūdzu <a href="/privacy-policy">izlasiet mūsu privātuma politiku</a>.',
        },
      ],
    },
  },
}
