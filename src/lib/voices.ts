export type Provider = 'elevenlabs' | 'openai' | 'browser'

export type VoiceDef = {
  id: string // unique: provider:voiceId[:style]
  provider: Provider
  voiceId: string
  name: string
  desc: string
  gender?: 'female' | 'male' | 'neutral'
  style?: string // instructions for OpenAI gpt-4o-mini-tts
  lang?: string // for browser voices
}

// ElevenLabs premade voices (all speak Hindi + English with the multilingual / flash models)
const EL: Array<[string, string, string, 'female' | 'male']> = [
  ['21m00Tcm4TlvDq8ikWAM', 'Rachel', 'Calm, warm narrator', 'female'],
  ['EXAVITQu4vr4xnSDxMaL', 'Sarah', 'Soft, confident', 'female'],
  ['FGY2WhTYpPnrIDTdsKH5', 'Laura', 'Upbeat, quirky', 'female'],
  ['XB0fDUnXU5powFXDhCwa', 'Charlotte', 'Seductive, Swedish-English', 'female'],
  ['Xb7hH8MSUJpSbSDYk0k2', 'Alice', 'Confident British', 'female'],
  ['XrExE9yKIg1WjnnlVkGX', 'Matilda', 'Friendly, warm', 'female'],
  ['cgSgspJ2msm6clMCkdW9', 'Jessica', 'Expressive, young', 'female'],
  ['pFZP5JQG7iQjIQuC4Bku', 'Lily', 'Warm British', 'female'],
  ['AZnzlk1XvdvUeBnXmlld', 'Domi', 'Strong, assertive', 'female'],
  ['MF3mGyEYCl7XYWbV9V6O', 'Elli', 'Emotional, young', 'female'],
  ['LcfcDJNUP1GQjkzn1xUU', 'Emily', 'Calm, meditative', 'female'],
  ['ThT5KcBeYPX3keUQqHPh', 'Dorothy', 'Pleasant British', 'female'],
  ['jBpfuIE2acCO8z3wKNLl', 'Gigi', 'Childlike, animated', 'female'],
  ['jsCqWAovK2LkecY7zXl4', 'Freya', 'Overhyped, lively', 'female'],
  ['oWAxZDx7w5VEj9dCyTzz', 'Grace', 'Gentle Southern', 'female'],
  ['pMsXgVXv3BLzUgSXRplE', 'Serena', 'Pleasant, mature', 'female'],
  ['piTKgcLEGmPE4e6mEKli', 'Nicole', 'Whispery, soft', 'female'],
  ['z9fAnlkpzviPz146aGWa', 'Glinda', 'Witchy, theatrical', 'female'],
  ['zrHiDhphv9ZnVXBqCLjz', 'Mimi', 'Childish, playful', 'female'],
  ['SAz9YHcvj6GT2YYXdXww', 'River', 'Relaxed, neutral', 'female'],
  ['JBFqnCBsd6RMkjVDRZzb', 'George', 'Warm British storyteller', 'male'],
  ['TX3LPaxmHKxFdv7VOQHJ', 'Liam', 'Articulate, young', 'male'],
  ['nPczCjzI2devNBz1zQrb', 'Brian', 'Deep, resonant', 'male'],
  ['onwK4e9ZLuTAKqWW03F9', 'Daniel', 'Authoritative British', 'male'],
  ['pNInz6obpgDQGcFmaJgB', 'Adam', 'Deep, narrator', 'male'],
  ['ErXwobaYiN019PkySvjV', 'Antoni', 'Well-rounded, calm', 'male'],
  ['IKne3meq5aSn9XLyUdCD', 'Charlie', 'Casual Australian', 'male'],
  ['N2lVS1w4EtoT3dr4eOWO', 'Callum', 'Intense, husky', 'male'],
  ['TxGEqnHWrfWFTfGW9XjX', 'Josh', 'Deep, young', 'male'],
  ['VR6AewLTigWG4xSOukaG', 'Arnold', 'Crisp, strong', 'male'],
  ['bIHbv24MWmeRgasZH58o', 'Will', 'Friendly, chill', 'male'],
  ['cjVigY5qzO86Huf0OWal', 'Eric', 'Smooth, friendly', 'male'],
  ['iP95p4xoKVk53GoZ742B', 'Chris', 'Casual, natural', 'male'],
  ['29vD33N1CtxCmqQRPOHJ', 'Drew', 'Well-rounded news', 'male'],
  ['2EiwWnXFnvU5JabPnv8n', 'Clyde', 'War veteran, gritty', 'male'],
  ['5Q0t7uMcjvnagumLfvZi', 'Paul', 'Reporter', 'male'],
  ['CYw3kZ02Hs0563khs1Fj', 'Dave', 'Conversational', 'male'],
  ['D38z5RcWu1voky8WS1ja', 'Fin', 'Irish sailor', 'male'],
  ['GBv7mTt0atIp3Br8iCZE', 'Thomas', 'Calm, meditative', 'male'],
  ['ODq5zmih8GrVes37Dizd', 'Patrick', 'Shouty, energetic', 'male'],
  ['SOYHLrjzK2X1ezoPC6cr', 'Harry', 'Anxious, young', 'male'],
  ['ZQe5CZNOzWyzPSCn5a3c', 'James', 'Calm Australian', 'male'],
  ['Zlb1dXrM653N07WRdFW3', 'Joseph', 'British reporter', 'male'],
  ['bVMeCyTHy58xNoL34h3p', 'Jeremy', 'Excited Irish', 'male'],
  ['flq6f7yk4E4fJM5XTYuZ', 'Michael', 'Old, orotund', 'male'],
  ['g5CIjZEefAph4nQFvHAz', 'Ethan', 'Whisper, ASMR', 'male'],
  ['pqHfZKP75CvOlQylNhV4', 'Bill', 'Strong documentary', 'male'],
  ['t0jbNlBVZ17f02VDIeMI', 'Jessie', 'Raspy, old', 'male'],
  ['yoZ06aMxZJJ28mfd3POQ', 'Sam', 'Raspy, young', 'male'],
  ['zcAOhNBS3c14rBihAFp1', 'Giovanni', 'Italian-English', 'male'],
]

export const ELEVENLABS_VOICES: VoiceDef[] = EL.map(([voiceId, name, desc, gender]) => ({
  id: `elevenlabs:${voiceId}`,
  provider: 'elevenlabs',
  voiceId,
  name,
  desc,
  gender,
}))

// OpenAI gpt-4o-mini-tts voices × speaking styles
const OA: Array<[string, string, 'female' | 'male' | 'neutral']> = [
  ['alloy', 'Alloy', 'neutral'],
  ['ash', 'Ash', 'male'],
  ['ballad', 'Ballad', 'male'],
  ['coral', 'Coral', 'female'],
  ['echo', 'Echo', 'male'],
  ['fable', 'Fable', 'neutral'],
  ['nova', 'Nova', 'female'],
  ['onyx', 'Onyx', 'male'],
  ['sage', 'Sage', 'female'],
  ['shimmer', 'Shimmer', 'female'],
  ['verse', 'Verse', 'male'],
]
const STYLES: Array<[string, string, string]> = [
  ['natural', 'Natural', 'Speak naturally and warmly, like a friendly assistant. Use a natural Indian accent for Hindi.'],
  ['calm', 'Calm', 'Speak slowly, softly and calmly, soothing and gentle.'],
  ['energetic', 'Energetic', 'Speak with high energy, upbeat and excited, smiling voice.'],
  ['story', 'Storyteller', 'Speak like an expressive storyteller with dramatic, warm pacing.'],
]
export const OPENAI_VOICES: VoiceDef[] = OA.flatMap(([voiceId, name, gender]) =>
  STYLES.map(([sid, sname, instr]) => ({
    id: `openai:${voiceId}:${sid}`,
    provider: 'openai' as const,
    voiceId,
    name: `${name} · ${sname}`,
    desc: `OpenAI ${name}, ${sname.toLowerCase()} style`,
    gender,
    style: instr,
  })),
)

export function browserVoiceDefs(): VoiceDef[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return []
  let list: SpeechSynthesisVoice[] = []
  try {
    list = window.speechSynthesis.getVoices()
  } catch {
    return []
  }
  const score = (v: SpeechSynthesisVoice) =>
    (v.lang.toLowerCase().startsWith('hi') ? 0 : v.lang.toLowerCase().endsWith('in') ? 1 : v.lang.startsWith('en') ? 2 : 3)
  return [...list]
    .sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name))
    .map((v) => ({
      id: `browser:${v.voiceURI}`,
      provider: 'browser' as const,
      voiceId: v.voiceURI,
      name: v.name.replace(/^(Microsoft|Google)\s+/, '').slice(0, 48),
      desc: `Device voice · ${v.lang}${v.localService ? '' : ' · online'}`,
      lang: v.lang,
    }))
}

export const PREVIEW_TEXT = 'नमस्ते! मैं Zenvo हूँ। Hi, main aapki AI dost hoon — kya baat karein?'
