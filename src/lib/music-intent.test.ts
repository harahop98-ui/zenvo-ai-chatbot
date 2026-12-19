import { describe, expect, it } from 'vitest'
import { extractMusicTag, parseMusicIntent } from './music-intent'

describe('parseMusicIntent', () => {
  it.each([
    ['play Believer', 'believer'],
    ['Play the song Kesariya', 'kesariya'],
    ['please play shape of you by ed sheeran', 'shape of you by ed sheeran'],
    ['tum hi ho bajao', 'tum hi ho'],
    ['Arijit Singh ka gaana chalao', 'arijit singh'],
    ['kesariya song play karo', 'kesariya'],
    ['तुम ही हो गाना बजाओ', 'तुम ही हो'],
    ['केसरिया चला दो', 'केसरिया'],
    ['gaana sunao kesariya', 'kesariya'],
    ['Zenvo, play Kesariya', 'kesariya'],
  ])('play: %s', (input, query) => {
    const r = parseMusicIntent(input)
    expect(r?.kind).toBe('play')
    expect((r as any).query).toBe(query)
  })

  it('generic requests get a default query', () => {
    expect(parseMusicIntent('koi gaana bajao')).toMatchObject({ kind: 'play' })
    expect(parseMusicIntent('play some music')).toMatchObject({ kind: 'play' })
    expect(parseMusicIntent('गाना बजाओ')).toMatchObject({ kind: 'play' })
  })

  it.each([
    ['stop music', 'stop'],
    ['gaana band karo', 'stop'],
    ['गाना बंद करो', 'stop'],
    ['music band kar do', 'stop'],
    ['pause', 'pause'],
    ['next song', 'next'],
    ['agla gaana bajao', 'next'],
    ['अगला गाना', 'next'],
    ['skip', 'next'],
    ['resume music', 'resume'],
  ])('control: %s', (input, kind) => {
    expect(parseMusicIntent(input)?.kind).toBe(kind)
  })

  it.each(['joke sunao', 'ek kahani sunao', 'kuch sunao', 'what is the capital of India', 'start the timer', 'play a game with me', 'मुझे एक मज़ेदार fact बताओ'])(
    'ignores non-music: %s',
    (input) => {
      expect(parseMusicIntent(input)).toBeNull()
    },
  )
})

describe('extractMusicTag', () => {
  it('strips the tag and returns the intent', () => {
    const r = extractMusicTag('[[PLAY: Kesariya Arijit Singh]] Chaliye, Kesariya bajata hoon!')
    expect(r.display).toBe('Chaliye, Kesariya bajata hoon!')
    expect(r.intent).toEqual({ kind: 'play', query: 'Kesariya Arijit Singh' })
  })
  it('holds back an incomplete tag while streaming', () => {
    expect(extractMusicTag('[[PLAY: Kesa')).toMatchObject({ display: '', pending: true })
  })
  it('passes normal text through', () => {
    expect(extractMusicTag('Hello there')).toEqual({ display: 'Hello there', intent: null, pending: false })
  })
  it('reads control tags', () => {
    expect(extractMusicTag('[[MUSIC: stop]] Theek hai.').intent).toEqual({ kind: 'stop' })
  })
})
