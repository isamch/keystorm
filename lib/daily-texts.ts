import type { Lang } from '@/lib/types'

const DAILY_SHORT_TEXTS: Record<Lang, string[]> = {
  en: [
    'keep your eyes ahead and let your fingers find the next word.',
    'small steps, steady hands, one clean line at a time.',
    'speed follows calm. breathe, type, repeat.',
    'the clock is loud. your hands should be quiet.',
    'look one word ahead and trust the rhythm.',
    'a short run is a good run when the accuracy holds.',
  ],
  ar: [
    'لا تنظر إلى يديك. انظر إلى الكلمة التالية واترك أصابعك تجد طريقها.',
    'السرعة تأتي من الهدوء، والهدوء يأتي من التكرار كل يوم.',
    'خطوة صغيرة كل مرة، ويد ثابتة، وسطر واحد نظيف.',
    'انظر إلى الأمام، وخذ نفسا، ثم اكتب بثقة.',
  ],
  fr: [
    'garde les yeux devant et laisse tes doigts trouver le mot suivant.',
    "la vitesse suit le calme. respire, tape, recommence.",
    'un petit pas, une main stable, une ligne propre.',
    "le chrono est bruyant. tes mains doivent rester calmes.",
  ],
  arabizi: [
    'ma tchoufch f yeddik, chouf l kelma li jaya w khali swarek yjiw bouhdhom.',
    'sbar, breath, w type. l ferka katji m3a l rythme.',
    'khatwa sghira, yed thabta, w ster wahed n9i.',
    'l wa9t kaydouz, enta ghir 9is 3la l kelma li jaya.',
  ],
  es: [
    'no mires tus manos. mira la siguiente palabra y deja que tus dedos encuentren el ritmo.',
    'la velocidad sigue a la calma. respira, escribe, repite.',
    'un paso corto, una mano firme, una línea limpia.',
    'el reloj suena fuerte. tus manos deben estar tranquilas.',
  ],
  zgh: [
    'ur ttmuqqel ara deg ifassen-ik. muqqel awal i d-iteddun.',
    'lheff, nfes, w aru. l rythme i d-yettili s tazdayt.',
    'tamarcit tamecṭuḥt, afus ibeṛṛen, w izirig yeṣfan.',
    'l lweqt iṛuḥ. kkes tiririt ɣer wawal i d-iteddun.',
  ],
}

export function randomDailyText(lang: Lang, exclude?: string) {
  const pool = DAILY_SHORT_TEXTS[lang]?.filter((text) => text !== exclude) ?? []
  const choices = pool.length ? pool : DAILY_SHORT_TEXTS[lang] ?? DAILY_SHORT_TEXTS.en
  return choices[Math.floor(Math.random() * choices.length)]
}
