export type MusicIntent =
  | { kind: 'play'; query: string }
  | { kind: 'stop' }
  | { kind: 'pause' }
  | { kind: 'resume' }
  | { kind: 'next' }

const DEFAULT_QUERY = 'Arijit Singh hits'

// words that only mean "music" / "song" and are never a song name on their own
const FILLER =
  /\b(the|a|an|some|any|song|songs|music|track|gaana|gana|gane|gaane|geet|koi|ek|achha|accha|acha|sa|please|plz|pls|mujhe|mere liye|for me|ka|ke|ki|wala|vala|wali|vali|by)\b|गाना|गाने|गीत|संगीत|म्यूज़िक|म्यूजिक|सॉन्ग|कोई|एक|अच्छा|सा|प्लीज़|प्लीज|मुझे|मेरे लिए|का|के|की|वाला|वाली/gi

const MUSIC_WORD = /\b(music|song|songs|gaana|gana|gaane|gane|track)\b|गाना|गाने|गीत|संगीत|म्यूज़िक|म्यूजिक|सॉन्ग/i

function tidy(q: string): string {
  return q
    .replace(/[.,!?।"'“”]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const EDGE_TAIL =
  /\s+(song|songs|music|track|gaana|gana|gane|gaane|गाना|गाने|गीत|सॉन्ग|please|plz|pls|प्लीज़|प्लीज|na|ना|zara|ज़रा|जरा|ka|ke|ki|का|के|की|wala|vala|wali|vali|वाला|वाली)$/i
const EDGE_HEAD = /^(the|a|an|some|any|koi|ek|कोई|एक|song|gaana|gana|गाना|सॉन्ग|music)\s+/i

function queryFrom(raw: string): string {
  let q = tidy(raw)
  if (!tidy(q.replace(FILLER, ' '))) return DEFAULT_QUERY
  for (let prev = ''; prev !== q; ) {
    prev = q
    q = q.replace(EDGE_TAIL, '').replace(EDGE_HEAD, '')
  }
  return tidy(q) || DEFAULT_QUERY
}

const HI_VERB =
  /(bajao|baja\s*do|bajaao|bajado|chalao|chala\s*do|chalado|sunao|suna\s*do|sunado|lagao|laga\s*do|lagado|play\s*karo|play\s*kar\s*do|play\s*kr\s*do|play\s*kijiye|bajaiye|chalaiye|sunaiye|lagaiye|बजाओ|बजा\s*दो|बजाइए|बजाइये|चलाओ|चला\s*दो|चलाइए|चलाइये|सुनाओ|सुना\s*दो|सुनाइए|सुनाइये|लगाओ|लगा\s*दो|लगाइए|प्ले\s*करो|प्ले\s*कर\s*दो|प्ले\s*कीजिए)/i

/**
 * Recognises clear music commands so they run instantly without a round-trip to the AI.
 * Returns null for anything else (the AI can still trigger music for fuzzier requests).
 */
export function parseMusicIntent(input: string): MusicIntent | null {
  const t = tidy(input.toLowerCase().replace(/^(hey|hi|ok|okay|zenvo|ज़ेनवो|जेनवो)[\s,]+/gi, '').replace(/^(zenvo|ज़ेनवो|जेनवो)[\s,]+/i, ''))
  if (!t || t.length > 140) return null

  // stop / pause / resume / next
  if (
    /^(stop|band\s*karo|band\s*kar\s*do|bandh\s*karo|ruko|रोको|बंद\s*करो|बंद\s*कर\s*दो)\s+(the\s+)?(music|song|gaana|gana|गाना|म्यूज़िक|म्यूजिक|संगीत)$/i.test(t) ||
    /^(the\s+)?(music|song|gaana|gana|गाना|म्यूज़िक|म्यूजिक|संगीत)\s+(stop|band|bandh|बंद)(\s*(karo|kar\s*do|kijiye|करो|कर\s*दो|कीजिए))?(\s*(na|please|ना))?$/i.test(t) ||
    /^stop\s+playing$/.test(t)
  )
    return { kind: 'stop' }
  if (/^(pause|pause\s+(the\s+)?(music|song|gaana)|(music|song|gaana|gana|गाना)\s+(pause|रोको|रोक\s*दो)(\s*karo|\s*करो)?|पॉज़(\s*करो)?|पॉज(\s*करो)?)$/i.test(t))
    return { kind: 'pause' }
  if (/^(resume|resume\s+(the\s+)?(music|song)|continue\s+(the\s+)?(music|song)|(music|song|gaana|gana|गाना)\s+(resume|wapas\s+chalao|phir\s+se\s+chalao|फिर\s+से\s+चलाओ)|फिर\s+से\s+चलाओ)$/i.test(t))
    return { kind: 'resume' }
  if (/^((play\s+)?(the\s+)?next(\s+(song|track))?|skip(\s+(this|the)?\s*(song|track))?|agla(\s+(gaana|gana|song))?(\s+(bajao|chalao|lagao))?|अगला(\s+(गाना|सॉन्ग))?(\s+(बजाओ|चलाओ|लगाओ))?|dusra\s+(gaana|gana|song)(\s+(bajao|chalao|lagao))?|दूसरा\s+गाना(\s+(बजाओ|चलाओ|लगाओ))?)$/i.test(t))
    return { kind: 'next' }

  // English: "play X", "play the song X", "put on X", "start some music"
  let m = t.match(/^(?:can you\s+|could you\s+|please\s+)?(?:play|put\s+on|start)\s+(?:me\s+)?(.+)$/i)
  if (m) {
    const rest = m[1]
    if (/\b(game|games|quiz|khel|cricket|football|chess|video|role|with me)\b|खेल/i.test(rest) && !MUSIC_WORD.test(rest)) return null
    // "start" alone is too vague unless it mentions music
    if (/^start\b/i.test(t.replace(/^(can you|could you|please)\s+/i, '')) && !MUSIC_WORD.test(rest)) return null
    return { kind: 'play', query: queryFrom(rest) }
  }
  if (/^(play|play music|play a song|play some music|music|music please)$/i.test(t)) return { kind: 'play', query: DEFAULT_QUERY }

  // Hindi / Hinglish: "<X> (ka gaana) bajao", "gaana bajao <X>", "प्ले करो <X>"
  m = t.match(new RegExp(`^(.*?)\\s*${HI_VERB.source}(?:\\s+(na|please|zara|ना|प्लीज़|ज़रा))?$`, 'i'))
  if (m) {
    const before = m[1] || ''
    // only treat as music if it mentions music or names something to play
    if (!before.trim()) return { kind: 'play', query: DEFAULT_QUERY }
    if (/^(kuch|कुछ)\s*$/i.test(before)) return null
    // "sunao" is also used for jokes / stories — require a music word for it
    const verb = t.slice(before.length)
    if (/sun|सुन/i.test(verb) && !MUSIC_WORD.test(before)) return null
    return { kind: 'play', query: queryFrom(before) }
  }
  m = t.match(new RegExp(`^(?:(?:koi|ek|कोई|एक)\\s+)?((?:song|gaana|gana|गाना|सॉन्ग|music)\\s+)?${HI_VERB.source}\\s+(.+)$`, 'i'))
  if (m) {
    const rest = m[m.length - 1]
    if (/^(sun|सुन)/i.test(t) && !MUSIC_WORD.test(rest)) return null
    return { kind: 'play', query: queryFrom(rest) }
  }
  return null
}

/** The AI can start music by putting `[[PLAY: query]]` or `[[MUSIC: stop|pause|resume|next]]` in its reply. */
export function extractMusicTag(text: string): { display: string; intent: MusicIntent | null; pending: boolean } {
  const lead = text.match(/^\s*\[\[/)
  if (lead && !text.includes(']]')) return { display: '', intent: null, pending: text.length < 200 }
  let intent: MusicIntent | null = null
  const display = text.replace(/\[\[\s*(PLAY|MUSIC)\s*:\s*([^\]]*)\]\]\s*/gi, (_, k: string, v: string) => {
    const val = v.trim()
    if (!intent) {
      if (k.toUpperCase() === 'PLAY') intent = { kind: 'play', query: val || DEFAULT_QUERY }
      else if (/^(stop|pause|resume|next)$/i.test(val)) intent = { kind: val.toLowerCase() as 'stop' }
    }
    return ''
  })
  return { display, intent, pending: false }
}
