import { workTracks, type Work } from './classical'

/**
 * Which works to start with, taken from Open Opus (openopus.org), an open
 * database of classical metadata whose editors flag works as "popular" and
 * "recommended". Its data is public domain (CC0).
 *
 * The mapping is fixed and was checked by hand, not matched at runtime: the
 * catalog's titles come from file names ('Fur Elise', 'Emporor's Hymn'), and
 * fuzzy matching them against 25,000 Open Opus works confidently picks the
 * wrong one for anything obscure. A catalog work that is an excerpt, or one
 * piece of a set, points at the Open Opus work it belongs to.
 *
 * Each row: the Open Opus work, its flags (p = popular, r = recommended), and
 * the catalog work ids that are it — the preferred one first.
 */
type Flags = 'pr' | 'p' | 'r'

const OPEN_OPUS: [work: string, flags: Flags, ids: string[]][] = [
  ['Adagio, for violin, strings and organ in G minor, T. Mi 26', 'p', ['albinoni--adagio']],
  ['Brandenburg Concerto no. 3 in G major, BWV.1048', 'pr', ['bach--brandenburg-concerto-no-3']],
  ['Christmas Oratorio, BWV.248', 'r', ['bach--sinfonia-in-g-from-christmas-oratorio']],
  [
    'Orchestral Suite no. 2 in B minor, BWV.1067',
    'r',
    [
      'bach--minuet-and-badinerie-from-orchestral-suite-no-2-in-b-minor',
    ],
  ],
  [
    'Orchestral Suite no. 3 in D major, BWV.1068',
    'pr',
    [
      'bach--air-from-orchestral-suite-no-3-in-d',
    ],
  ],
  ['Toccata and fugue in D minor, BWV.565', 'pr', ['bach--toccata-in-d-minor']],
  ['Bagatelle in A minor, WoO 59, "Für Elise"', 'p', ['beethoven--fur-elise']],
  [
    'Piano Sonata no. 14 in C sharp minor, op. 27 no. 2, "Moonlight"',
    'p',
    [
      'beethoven--moonlight-sonata',
    ],
  ],
  [
    'Symphony no. 3 in E flat major, op. 55, "Eroica"',
    'r',
    [
      'beethoven--symphony-no-3-in-e-flat-major-eroica-op-55',
    ],
  ],
  ['Symphony no. 5 in C minor, op. 67', 'pr', ['beethoven--symphony-no-5']],
  ['Carmen', 'pr', ['bizet--les-toreadors-from-carmen']],
  ['In the Steppes of Central Asia', 'pr', ['borodin--in-the-steppes-of-central-asia']],
  ['String Quartet no. 2 in D', 'r', ['borodin--string-quartet-no-2-in-d-major']],
  ['Symphony no. 3 in F major, op. 90', 'pr', ['brahms--symphony-no-3-in-f-major-op-90']],
  ['Symphony no. 4 in E minor, op. 98', 'pr', ['brahms--symphony-no-4-in-e-minor-op-98']],
  ['Ballade no. 1 in G minor, op. 23', 'r', ['chopin--ballade-no-1-op-23']],
  ['Ballade no. 2 in F major, op. 38', 'r', ['chopin--ballade-no-2-op-38']],
  ['Ballade no. 3 in A flat major, op. 47', 'r', ['chopin--ballade-no-3-op-47']],
  ['Ballade no. 4 in F minor, op. 52', 'r', ['chopin--ballade-no-4-op-52']],
  [
    'Cello Sonata in G minor, op. 65',
    'r',
    [
      'chopin--sonata-for-piano-and-cello-in-g-minor-op-65-i-allegro-moderato',
      'chopin--sonata-for-piano-and-cello-in-g-minor-op-65-ii-scherzo',
      'chopin--sonata-for-piano-and-cello-in-g-minor-op-65-iii-largo',
      'chopin--sonata-for-piano-and-cello-in-g-minor-op-65-iv-finale-allegro',
    ],
  ],
  [
    'Nocturnes, op. 9',
    'pr',
    [
      'chopin--nocturne-op-9-no-2-in-e-flat-major',
      'chopin--nocturne-op-9-no-1-in-b-flat-minor',
      'chopin--nocturne-op-9-no-3',
      'chopin--nocturneop9no2',
    ],
  ],
  [
    'Polonaise no. 6 in A flat major, op. 53, "Heroic"',
    'pr',
    [
      'chopin--polonaise-op-53-in-a-flat-major-heroic',
    ],
  ],
  [
    'Preludes, op. 28',
    'pr',
    [
      'chopin--prelude-op-28-no-15',
      'chopin--prelude-op-28-no-1',
      'chopin--prelude-op-28-no-10',
      'chopin--prelude-op-28-no-11',
      'chopin--prelude-op-28-no-12',
      'chopin--prelude-op-28-no-13',
      'chopin--prelude-op-28-no-14',
      'chopin--prelude-op-28-no-16',
      'chopin--prelude-op-28-no-17',
      'chopin--prelude-op-28-no-18',
      'chopin--prelude-op-28-no-19',
      'chopin--prelude-op-28-no-21',
      'chopin--prelude-op-28-no-22',
      'chopin--prelude-op-28-no-23',
      'chopin--prelude-op-28-no-24',
      'chopin--prelude-op-28-no-3',
      'chopin--prelude-op-28-no-5',
      'chopin--prelude-op-28-no-6',
      'chopin--prelude-op-28-no-7',
      'chopin--prelude-op-28-no-9',
    ],
  ],
  [
    'Waltzes, op. 64',
    'p',
    [
      'chopin--waltz-op-64-no-1-in-d-flat-major',
      'chopin--waltz-no-8-op-64-no-3-ab-major',
      'chopin--waltz-op-64-no-2-in-c-sharp-minor',
    ],
  ],
  ['Coppélia', 'r', ['delibes--notturno-from-coppelia']],
  [
    'String Quartet no. 12 in F, op. 96, "American"',
    'pr',
    [
      'dvorak--string-quartet-no-12-in-f-major-op-96-american',
    ],
  ],
  [
    'Symphony no. 9 in E minor, op. 95, "From the New World"',
    'pr',
    [
      'dvorak--symphony-no-9-from-the-new-world',
    ],
  ],
  ['Military Marches, op. 39, "Pomp and Circumstance"', 'p', ['elgar--pomp-and-circumstance']],
  ['Orfeo ed Euridice', 'pr', ['gluck--dance-of-the-blessed-spirits-from-orpheus-and-eurydice']],
  [
    'Peer Gynt Suite no. 1, op. 46',
    'pr',
    [
      'grieg--morning-from-peer-gynt',
      'grieg--peer-gynt-suite-no-1-op-46',
    ],
  ],
  [
    'Concerto Grosso in A minor, op. 6, no. 4, HWV.322',
    'r',
    [
      'handel--concerto-grosso-in-a-minor-op-6-no-4',
    ],
  ],
  ['Messiah, HWV.56', 'pr', ['handel--hallelujah-from-messiah']],
  ['Water Music Suite no. 2 in D major, HWV.349', 'pr', ['handel--water-music-suite-no-2-in-d']],
  [
    'String Quartet in C major, Hob.III:77, op. 76, no. 3, "Emperor"',
    'r',
    [
      'haydn--emporor-s-hymn-from-string-quartet-in-c',
    ],
  ],
  [
    'String Quartet in D major, Hob.III:63, op. 64, no. 5, "Lark"',
    'r',
    [
      'haydn--string-quartet-in-d-op-645-h-363-lark',
    ],
  ],
  ['Symphony no. 94 in G, Hob.I:94, "Surprise"', 'pr', ['haydn--symphony-no-94-surprise']],
  ['Trumpet Concerto in E flat major, Hob.VIIe:1', 'r', ['haydn--trumpet-concerto-in-e-flat']],
  ['19 Hungarian Rhapsodies, S.244, R.106', 'r', ['liszt--hungarian-rhapsody-no-2']],
  ['Les Préludes, S.97', 'pr', ['liszt--les-preludes']],
  ['Liebesträume', 'p', ['liszt--liebestraum-no-3-in-a-flat']],
  ['Symphony no. 5 in C sharp minor', 'pr', ['mahler--symphony-no-5']],
  ['Méditation, for violin and orchestra', 'pr', ['massenet--meditation-from-thais']],
  [
    'A Midsummer Night\'s Dream, op. 61',
    'pr',
    [
      'mendelssohn--wedding-march-from-a-midsummer-night-s-dream',
    ],
  ],
  [
    'String Quartet no. 6 in F minor, op. 80',
    'r',
    [
      'mendelssohn--string-quartet-no-6-in-f-minor-op-80',
    ],
  ],
  [
    'Symphony no. 3 in A minor, op. 56, "Scottish"',
    'pr',
    [
      'mendelssohn--symphony-no-3-in-a-minor-scottish-op-56',
    ],
  ],
  [
    'Symphony no. 4 in A, op. 90, "Italian"',
    'pr',
    [
      'mendelssohn--symphony-no-4-in-a-italian',
      'mendelssohn--symphony-no-4-in-a-major-op-90-italian',
    ],
  ],
  [
    'The Hebrides: Overture in B minor, op. 26, "Fingal\'s Cave"',
    'r',
    [
      'mendelssohn--hebrides-overture-fingal-s-cave',
    ],
  ],
  ['Violin Concerto in E minor, op. 64', 'pr', ['mendelssohn--violin-concerto-in-e-minor']],
  ['Clarinet Concerto in A major, K.622', 'r', ['mozart--clarinet-concerto-in-a']],
  ['Don Giovanni, K.527', 'r', ['mozart--don-giovanni']],
  [
    'Le nozze di Figaro, K.492',
    'r',
    [
      'mozart--marriage-of-figaro',
      'mozart--the-marriage-of-figaro',
    ],
  ],
  ['Piano Concerto no. 21 in C major, K.467', 'pr', ['mozart--piano-concerto-no-21-in-c']],
  ['Piano Concerto no. 23 in A major, K.488', 'r', ['mozart--piano-concerto-no-23-in-a']],
  [
    'Piano Sonata no. 11 in A major, K.331, "Alla turca"',
    'pr',
    [
      'mozart--rondo-alla-turca-from-piano-sonata-in-a',
    ],
  ],
  ['Serenade in G major, K.525, "Eine Kleine Nachtmusik"', 'p', ['mozart--eine-kleine-nachtmusik']],
  [
    'String Quartet no. 19 in C major, K.465, "Dissonance"',
    'pr',
    [
      'mozart--string-quartet-no-19-in-c-k-465-dissonance',
    ],
  ],
  [
    'Symphony no. 40 in G minor, K.550',
    'pr',
    [
      'mozart--symphony-no-40',
      'mozart--symphony-no-40-in-g-minor-k-550',
    ],
  ],
  ['The Magic Flute, K.620', 'pr', ['mozart--magic-flute-overture', 'mozart--the-magic-flute']],
  ['Violin Concerto no. 3 in G major, K.216', 'r', ['mozart--violin-concerto-no-3-in-g']],
  [
    'Violin Concerto no. 5 in A major, K.219, "Turkish"',
    'r',
    [
      'mozart--violin-concerto-no-5-in-a',
    ],
  ],
  ["Les contes d'Hoffmann", 'r', ['offenbach--barcarolle-from-the-tales-of-hoffmann']],
  ['Orphée aux Enfers', 'pr', ['offenbach--orpheus-in-the-underworld']],
  [
    'Canon and Gigue in D major, for 3 violins and continuo, T.337, "Pachelbel\'s Canon"',
    'pr',
    [
      'pachelbel--canon-in-d',
    ],
  ],
  ['Boléro', 'pr', ['ravel--bolero']],
  ['Capriccio espagnol, op. 34', 'pr', ['rimsky-korsakov--alborado-from-capriccio-espagnol']],
  [
    'Russian Easter Festival Overture, op. 36',
    'pr',
    [
      'rimsky-korsakov--russian-easter-festival-overture-op-36',
    ],
  ],
  ['Il barbiere di Siviglia', 'pr', ['rossini--the-barber-of-seville']],
  ['Piano Sonata no. 19 in C minor, D.958', 'r', ['schubert--sonata-in-c-minor-d-958']],
  ['Piano Sonata no. 20 in A major, D.959', 'r', ['schubert--sonata-in-a-minor-d-959']],
  [
    'Symphony no. 8 in B minor, D.759, "Unfinished"',
    'pr',
    [
      'schubert--symphony-no-8-in-b-minor-unfinished',
    ],
  ],
  ['Kinderszenen, op. 15', 'p', ['schumann--traumerei']],
  ['Finlandia, op. 26', 'pr', ['sibelius--finlandia']],
  ['The Bartered Bride, JB 1:100', 'pr', ['smetana--the-bartered-bride']],
  ['Má vlast, JB 1:112', 'pr', ['smetana--ma-vlast', 'smetana--the-moldau']],
  ['An der schönen, blauen Donau, op. 314', 'pr', ['strauss-ii--the-blue-danube']],
  ['Kaiser-Walzer, op. 437', 'pr', ['strauss-ii--emperor-waltz']],
  ['Tritsch-Tratsch-Polka, op. 214', 'pr', ['strauss-ii--tritsch-tratsch-polka']],
  ['Also sprach Zarathustra, op. 30', 'pr', ['strauss-r--also-sprach-zarathustra']],
  ['Eugene Onegin, op. 24', 'r', ['tchaikovsky--polonaise-from-eugene-onegin']],
  ['Nutcracker, op. 71a', 'pr', ['tchaikovsky--waltz-of-the-flowers-from-the-nutcracker']],
  [
    'Piano Concerto no. 1 in B flat minor, op. 23',
    'pr',
    [
      'tchaikovsky--piano-concerto-no-1-in-b-flat-minor',
    ],
  ],
  ['Slavonic March, op. 31', 'p', ['tchaikovsky--marche-slave-op-31']],
  [
    'Symphony no. 6 in B minor, op. 74, "Pathétique"',
    'r',
    [
      'tchaikovsky--symphony-no-6-in-b-minor-op-74-pathetique',
    ],
  ],
  ['La forza del destino', 'r', ['verdi--the-force-of-destiny-overture']],
  ['La traviata', 'pr', ['verdi--la-traviata']],
  ['Nabucco', 'p', ['verdi--nabucco']],
  [
    'Flute Concerto in G minor, RV.439, "La Notte"',
    'pr',
    [
      'vivaldi--flute-concerto-in-g-minor-la-notte',
    ],
  ],
  ['The Four Seasons', 'pr', ['vivaldi--the-four-seasons']],
  ['Die Walküre, WWV 86b', 'pr', ['wagner--ride-of-the-valkyries-from-the-valkyrie']],
  [
    'Götterdämmerung, WWV 86d',
    'pr',
    [
      'wagner--siegfried-s-death-and-funeral-march-from-twilight-of-the-gods',
    ],
  ],
  ['Der Freischütz, op. 77', 'pr', ['weber--der-freischutz']],
]

interface Pick {
  /** Composer + Open Opus work: catalog works sharing it are alternatives. */
  key: string
  flags: Flags
  order: number
}

const picks = new Map<string, Pick>()
OPEN_OPUS.forEach(([opus, flags, ids]) => {
  for (const id of ids) {
    picks.set(id, { key: `${id.split('--')[0]}--${opus}`, flags, order: picks.size })
  }
})

const RANK: Record<Flags, number> = { pr: 3, p: 2, r: 1 }

/**
 * The flagged works among `works`, one per Open Opus work (the fullest
 * version the catalog has — a whole symphony over its famous movement), best
 * first: popular and recommended, then popular, then recommended.
 */
function flagged(works: Work[]): { work: Work; pick: Pick }[] {
  const best = new Map<string, { work: Work; pick: Pick; size: number }>()
  for (const work of works) {
    const pick = picks.get(work.id)
    if (!pick) continue
    const size = workTracks(work).length
    const held = best.get(pick.key)
    if (!held || size > held.size || (size === held.size && pick.order < held.pick.order)) {
      best.set(pick.key, { work, pick, size })
    }
  }
  return [...best.values()].sort(
    (a, b) =>
      RANK[b.pick.flags] - RANK[a.pick.flags] || b.size - a.size || a.pick.order - b.pick.order,
  )
}

/** The catalog's famous works: everything Open Opus calls popular. */
export function essentialWorks(works: Work[]): Work[] {
  return flagged(works)
    .filter(({ pick }) => pick.flags !== 'r')
    .map(({ work }) => work)
}

/** Where to begin with one composer: their popular and recommended works. */
export function startHere(works: Work[], limit = 5): Work[] {
  return flagged(works)
    .slice(0, limit)
    .map(({ work }) => work)
}

/**
 * A shelf of `count` essentials that is the same all day and different
 * tomorrow, dealt one composer at a time so no single name fills it.
 */
export function essentialsShelf(works: Work[], count: number, day: number): Work[] {
  const byComposer = new Map<string, Work[]>()
  for (const work of essentialWorks(works)) {
    const list = byComposer.get(work.composerName) ?? []
    list.push(work)
    byComposer.set(work.composerName, list)
  }
  const lists = [...byComposer.values()]
  const rounds = Math.max(0, ...lists.map((list) => list.length))
  const dealt: Work[] = []
  for (let round = 0; round < rounds; round++) {
    for (const list of lists) {
      if (list[round]) dealt.push(list[round])
    }
  }
  if (dealt.length <= count) return dealt
  const start = (day * count) % dealt.length
  return [...dealt.slice(start), ...dealt.slice(0, start)].slice(0, count)
}
