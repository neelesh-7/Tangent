import { describe, expect, it } from 'vitest'

/**
 * Owner rule (Nov 26 2026): "practice" everywhere, the verb included ("Practice again",
 * "practiced", "practicing"), never the verb spelling with an s. This scans everything the site
 * and its server are built from (pages, content, captions, comments and tests too), so the old
 * spelling can't creep back in. Vite's ?raw glob keeps this test free of node:fs; the pattern is
 * built from parts so this file doesn't match itself.
 */
const FILES = import.meta.glob(
  [
    '/src/**/*.{ts,tsx,css,json,md,html}',
    '/server/**/*.{ts,mjs,js,json,md,sql}',
    '/scripts/**/*.{mjs,js,ts,sh,md}',
    '/docs/**/*.md',
    '/media/captions/*.vtt',
    '/public/*.{svg,webmanifest}',
    '/index.html',
    '/admin.html',
    '!**/node_modules/**',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>

const OLD = new RegExp(`\\bpracti${'s'}(?:e|ed|es|ing)\\b`, 'i')

/**
 * Owner rule: Canadian spelling in what students read. The captions play on the video, and the
 * transcript under it is built from the same files (useTranscript.ts fetches the lesson's
 * captions), so they follow the rule too. Only the US forms below are banned: -ize endings are
 * Canadian as well, and "practice" stays as it is (see above).
 */
const US_FORMS = [
  '(?:kilo|centi|milli)?meters?', // kilometre, centimetre, metre (word start only: parameter, diameter are fine)
  '(?:milli)?liters?', // litre
  // colour, favourite, neighbourhood, behavioural, rigour (but vaporize, rigorous, humorous, honorary are Canadian too)
  '(?:behavior|candor|color|endeavor|favor|flavor|harbor|honor|humor|labor|neighbor|odor|rigor|rumor|savior|tumor|vapor|vigor)(?:s|ed|ing|ful|less|able|ably|al|hood|hoods|ite|ites)?',
  '(?:center|fiber|theater|caliber|luster|meager|somber|maneuver)(?:s|ed|ing)?', // centre, fibre, manoeuvre
  'gray(?:s|ed|ing|er|est|ish)?',
  '(?:defense|offense|pretense)s?',
  'travel(?:ed|ing|er|ers)', // travelled, travelling, traveller
  // labelled, modelling, cancelled, equalled, funnelled
  '(?:label|model|cancel|total|signal|level|fuel|equal|dial|funnel|tunnel|channel|marvel|shovel|quarrel|counsel)(?:ed|ing)',
]
const US = new RegExp(`\\b(?:${US_FORMS.join('|')})\\b`, 'i')

const CAPTIONS = Object.entries(FILES).filter(([file]) => file.startsWith('/media/captions/'))

/** Cue text only: timing lines ("00:00:01.000 --> 00:00:04.000") carry no words. */
function usHits(file: string, text: string): string[] {
  return text
    .split('\n')
    .flatMap((line, i) => (!line.includes('-->') && US.test(line) ? [`${file}:${i + 1}: ${line.trim().slice(0, 120)}`] : []))
}

describe('spelling', () => {
  it('says "practice", never the s spelling, anywhere in the site', () => {
    expect(Object.keys(FILES).length).toBeGreaterThan(100)
    const hits = Object.entries(FILES).flatMap(([file, text]) =>
      text.split('\n').flatMap((line, i) => (OLD.test(line) ? [`${file}:${i + 1}: ${line.trim().slice(0, 120)}`] : [])),
    )
    expect(hits).toEqual([])
  })

  it('uses Canadian spelling in every caption file (the video captions and the transcript)', () => {
    expect(CAPTIONS.length).toBeGreaterThan(10)
    expect(CAPTIONS.flatMap(([file, text]) => usHits(file, text))).toEqual([])
    // the three related rates lessons, where the US forms were
    const text = Object.fromEntries(CAPTIONS)
    expect(text['/media/captions/related-rates-cartesian.vtt']).toMatch(/\b30 kilometres per hour\b/)
    expect(text['/media/captions/related-rates-cartesian.vtt']).toMatch(/\btravelled\b/)
    expect(text['/media/captions/related-rates-cartesian.vtt']).toMatch(/\blabelled\b/)
    expect(text['/media/captions/related-rates-cones.vtt']).toMatch(/\bnine metres deep\b/)
    expect(text['/media/captions/related-rates-spheres.vtt']).toMatch(/\bcentimetres squared\b/)
    expect(text['/media/captions/related-rates-spheres.vtt']).toMatch(/\bfavourite\b/)
  })

  it('the caption check catches the US forms and lets the Canadian ones through', () => {
    const us = [
      'heading south at 20 kilometers per hour',
      'and here we have one kilometer',
      'a conical tank is nine meters deep',
      'grows at 0.5 centimeters per second',
      'so because the centimeter is',
      'we know that it traveled 30',
      'As I labeled',
      'not my favorite unit',
      'two liters of water',
      'the color of the graph',
      'the center of the circle',
      'these terms canceled out',
      'we modeled the tank',
      'in a small neighborhood of the point',
      'without too much rigor',
      'the gray curve',
      'the water is funneled into the cone',
    ]
    const canadian = [
      'heading south at 20 kilometres per hour',
      'a conical tank is nine metres deep',
      'grows at 0.5 centimetres per second',
      'we know that it travelled 30',
      'As I labelled',
      'not my favourite unit',
      'two litres of water',
      'the colour of the graph',
      'the centre of the circle',
      'these terms cancelled out',
      'the parameters, the diameter and the perimeter',
      'recognize, memorize and visualize',
      'practice the related rates questions',
      'cancel the terms, label the sides, model the tank',
      'in a small neighbourhood of the point, without too much rigour',
      'a rigorous proof, a humorous example, an honorary degree, vaporize the water',
      'the grey curve, the funnel and the tunnel',
    ]
    for (const line of us) expect(usHits('x.vtt', line), line).toHaveLength(1)
    for (const line of canadian) expect(usHits('x.vtt', line), line).toEqual([])
    // a timing line is never read as text
    expect(usHits('x.vtt', '00:00:00.100 --> 00:00:04.970')).toEqual([])
  })
})
