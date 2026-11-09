export type LandingLangId = 'en' | 'ar' | 'fr' | 'ary' | 'zgh' | 'es'

export type LandingLangCopy = {
  id: LandingLangId
  label: string
  native: string
  htmlLang: string
  dir: 'ltr' | 'rtl'
  font: 'sans' | 'arabic' | 'tifinagh'
  quoteDir: 'ltr' | 'rtl'
  quoteFont: 'sans' | 'arabic' | 'tifinagh'
  eyebrow: string
  title: string
  body: string
  quote: string
  quoteTranslation: string
  features: [string, string, string, string]
  note: string
}

export const LANDING_LANG_ORDER: LandingLangId[] = ['en', 'ar', 'fr', 'ary', 'zgh', 'es']

export const LANDING_LANG_COPY: Record<LandingLangId, LandingLangCopy> = {
  en: {
    id: 'en',
    label: 'English',
    native: 'EN',
    htmlLang: 'en',
    dir: 'ltr',
    font: 'sans',
    quoteDir: 'rtl',
    quoteFont: 'arabic',
    eyebrow: 'Multi-script first',
    title: 'Arabic is not a translation. It is a first-class citizen.',
    body: 'The typing world serves Arabic with tutorials, not games. We build the engine around it: logical code-point comparison, correct RTL mirroring, lam-alef ligatures, and hamza variants measured separately.',
    quote: 'لا تنظر إلى يديك. انظر إلى الكلمة التالية، ودع أصابعك تجد طريقها وحدها.',
    quoteTranslation: 'Don’t look at your hands. Look at the next word.',
    features: ['RTL UI mirrored', 'Grapheme-accurate', 'Arabic 101 + AZERTY', 'Tashkeel off by default'],
    note: 'Primary metric is CPM for every script. WPM is a derived display value, never a silent comparison.',
  },
  ar: {
    id: 'ar',
    label: 'Arabic',
    native: 'عربي',
    htmlLang: 'ar',
    dir: 'rtl',
    font: 'arabic',
    quoteDir: 'rtl',
    quoteFont: 'arabic',
    eyebrow: 'تعدد الكتابات أولاً',
    title: 'العربية ليست ترجمة. إنها مواطن من الدرجة الأولى.',
    body: 'عالم الطباعة يقدّم العربية بدروس لا بألعاب. نبني المحرك حولها: مقارنة منطقية للنقاط البرمجية، عكس صحيح للاتجاه من اليمين إلى اليسار، وصلات لام-ألف، ومتغيرات الهمزة تُقاس على حدة.',
    quote: 'لا تنظر إلى يديك. انظر إلى الكلمة التالية، ودع أصابعك تجد طريقها وحدها.',
    quoteTranslation: 'Don’t look at your hands. Look at the next word.',
    features: ['واجهة RTL معكوسة', 'دقة على مستوى الغرافيم', 'عربية 101 + AZERTY', 'التشكيل معطّل افتراضياً'],
    note: 'المقياس الأساسي هو CPM لكل كتابة. أما WPM فهو قيمة عرض مشتقة، وليس مقارنة صامتة.',
  },
  fr: {
    id: 'fr',
    label: 'French',
    native: 'FR',
    htmlLang: 'fr',
    dir: 'ltr',
    font: 'sans',
    quoteDir: 'ltr',
    quoteFont: 'sans',
    eyebrow: 'Multi-script d’abord',
    title: 'L’arabe n’est pas une traduction. C’est un citoyen de première classe.',
    body: 'Le monde du clavier sert l’arabe avec des tutoriels, pas des jeux. Nous construisons le moteur autour de lui : comparaison logique des points de code, miroir RTL correct, ligatures lam-alef et variantes de hamza mesurées séparément.',
    quote: 'Ne regardez pas vos mains. Regardez le mot suivant, et laissez vos doigts trouver leur chemin.',
    quoteTranslation: 'Don’t look at your hands. Look at the next word.',
    features: ['Interface RTL miroir', 'Précision des graphèmes', 'Arabe 101 + AZERTY', 'Tashkeel désactivé par défaut'],
    note: 'La métrique principale est le CPM pour chaque écriture. Le WPM n’est qu’une valeur d’affichage, jamais une comparaison silencieuse.',
  },
  ary: {
    id: 'ary',
    label: 'Darija · Arabizi',
    native: '3arbizi',
    htmlLang: 'ary',
    dir: 'ltr',
    font: 'sans',
    quoteDir: 'ltr',
    quoteFont: 'sans',
    eyebrow: 'Kol script 3andou blasso',
    title: 'L3arbiya machi tarjama. Hiya mouwatna men ddaraja l’oula.',
    body: '3alam dyal typing kay3ti l3arbiya dorous machi l3ab. 7na bnina l’engine 3liha: m9arana dyal les code points, RTL mzyan, ligatures lam-alef, w les variantes dyal hamza m9assa b wa7dha.',
    quote: 'Ma tchoufch l’yedik. Chouf l’kelma li jaya, w khelli swab3ek yl9aw triqhom wa7edhom.',
    quoteTranslation: 'Don’t look at your hands. Look at the next word.',
    features: ['RTL interface m9leba', 'Grapheme-accurate', '3arbiya 101 + AZERTY', 'Tashkeel mtfiya par défaut'],
    note: 'L’metriqa l’oula hiya CPM l kol script. WPM ghir display, machi m9arana mkhebya.',
  },
  zgh: {
    id: 'zgh',
    label: 'Amazigh',
    native: 'ⵜⴰⵎⴰⵣⵉⵖⵜ',
    htmlLang: 'zgh',
    dir: 'ltr',
    font: 'sans',
    quoteDir: 'ltr',
    quoteFont: 'tifinagh',
    eyebrow: 'Tira s tutlayin',
    title: 'Tamaziɣt maci tsuɣelt. Tga tutlayt tamzwarut.',
    body: 'Tamaziɣt tettwaru s tifinagh, s tira latin, neɣ s tira n ugafa. Nekni nebna aselkim i tmaziɣt s tifinagh d tira latin, zund tutlayin nniden.',
    quote: 'ⵓⵔ ⵜⵎⵓⵇⵇⴻⵍ ⴰⵔⴰ ⵉⴼⴰⵙⵙⴻⵏ ⵏⵏⴻⴽ. ⵎⵓⵇⵇⴻⵍ ⴰⵡⴰⵔ ⵏⵏⵉ ⵉⴷⴷⴰⵏ.',
    quoteTranslation: 'Ur tmuqqel ara ifassen-nnek. Muqqel awar-nni iddan.',
    features: ['Tifinagh d tira latin', 'Grapheme-accurate', 'Tamaziɣt 101 + AZERTY', 'Tashkeel off by default'],
    note: 'Asemmet amezwaru d CPM i kullu tira. WPM d azal n usken, maci d asemmet.',
  },
  es: {
    id: 'es',
    label: 'Spanish',
    native: 'ES',
    htmlLang: 'es',
    dir: 'ltr',
    font: 'sans',
    quoteDir: 'ltr',
    quoteFont: 'sans',
    eyebrow: 'Multi-script primero',
    title: 'El árabe no es una traducción. Es un ciudadano de primera clase.',
    body: 'El mundo de la escritura sirve al árabe con tutoriales, no con juegos. Construimos el motor a su alrededor: comparación lógica de puntos de código, espejo RTL correcto, ligaduras lam-alef y variantes de hamza medidas por separado.',
    quote: 'No mires tus manos. Mira la siguiente palabra y deja que tus dedos encuentren su camino.',
    quoteTranslation: 'Don’t look at your hands. Look at the next word.',
    features: ['Interfaz RTL reflejada', 'Precisión de grafemas', 'Árabe 101 + AZERTY', 'Tashkeel desactivado'],
    note: 'La métrica principal es CPM para cada escritura. WPM es un valor derivado, nunca una comparación silenciosa.',
  },
}

export function detectLandingLang(): LandingLangId {
  if (typeof navigator === 'undefined') return 'en'

  const tags = navigator.languages?.length ? navigator.languages : [navigator.language]

  for (const tag of tags) {
    const code = tag.toLowerCase().split('-')[0]
    if (code === 'zgh' || code === 'tzm' || code === 'shi' || code === 'ber') return 'zgh'
    if (code === 'ary') return 'ary'
    if (code === 'ar') return 'ar'
    if (code === 'fr') return 'fr'
    if (code === 'es') return 'es'
    if (code === 'en') return 'en'
  }

  return 'en'
}

export const FONT_CLASS: Record<LandingLangCopy['font'], string> = {
  sans: '',
  arabic: 'font-arabic',
  tifinagh: 'font-tifinagh',
}
