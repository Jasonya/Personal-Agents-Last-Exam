import type { Rating } from "./types.ts";

export interface TrailerInfo {
  youtubeId: string;
  videoTitle: string;
}

interface RatingRecord {
  official: string | null;
  clone: string | null;
  reason: string;
}

const trailers: Record<string, TrailerInfo> = {
  "disney-s-hexed-72478": {
    "youtubeId": "KXO21xZdUaM",
    "videoTitle": "Disney's Hexed | Official Trailer"
  },
  "focker-in-law-79564": {
    "youtubeId": "vyISuWUWcFs",
    "videoTitle": "Focker In-Law | Official Trailer"
  },
  "the-further-mis-adventures-of-cliff-booth-84204": {
    "youtubeId": "RjEZaUBbUvU",
    "videoTitle": "THE FURTHER MIS-ADVENTURES OF CLIFF BOOTH | Official Trailer | Netflix"
  },
  "hunger-games-sunrise-on-the-reaping-77249": {
    "youtubeId": "fS35YSjopjE",
    "videoTitle": "The Hunger Games: Sunrise on the Reaping (2026) Official Trailer – Joseph Zada"
  },
  "hunger-games-sunrise-on-the-reaping-sensory-friendly-screening-85176": {
    "youtubeId": "fS35YSjopjE",
    "videoTitle": "The Hunger Games: Sunrise on the Reaping (2026) Official Trailer – Joseph Zada"
  },
  "i-play-rocky-82739": {
    "youtubeId": "V_g_Ut0jO-0",
    "videoTitle": "I Play Rocky | Official Trailer"
  },
  "hershey-83726": {
    "youtubeId": "Dihu6iM__rI",
    "videoTitle": "HERSHEY | Official Trailer | In Theaters Nov 25 | Alexandra Daddario, Finn Wittrock | Angel"
  },
  "ebenezer-81938": {
    "youtubeId": "l_Ozo1xUgbU",
    "videoTitle": "Ebenezer | Official Trailer 2 (2026 Movie) - Johnny Depp, Ian McKellen, Rupert Grint, Sam Claflin"
  },
  "paper-tiger-84308": {
    "youtubeId": "ldCb77jXIsM",
    "videoTitle": "Paper Tiger - Official Teaser Trailer - In Theaters November"
  },
  "club-kid-84493": {
    "youtubeId": "guKEdb_iRXw",
    "videoTitle": "Club Kid | Official Trailer HD | A24"
  },
  "the-cat-in-the-hat-76536": {
    "youtubeId": "jz8pLlPhSeY",
    "videoTitle": "The Cat in the Hat | Official Trailer"
  },
  "godzilla-minus-zero-82570": {
    "youtubeId": "Pu0pH5BuCPM",
    "videoTitle": "GODZILLA MINUS ZERO | Official Trailer 3 - NOW PLAYING"
  },
  "wild-horse-nine-82937": {
    "youtubeId": "nOP_FtAnNtQ",
    "videoTitle": "Wild Horse Nine | Official trailer | HD | FR/NL | 2026"
  },
  "bitter-christmas-84564": {
    "youtubeId": "YTe1-7MVTmg",
    "videoTitle": "BITTER CHRISTMAS | Directed by Pedro Almodóvar | Official US Trailer (2026)"
  },
  "you-can-see-everything-85142": {
    "youtubeId": "HvW_N5p1q44",
    "videoTitle": "You Can See Everything | Official Trailer HD | A24"
  },
  "wildwood-82629": {
    "youtubeId": "W8q_hYcu-fQ",
    "videoTitle": "WILDWOOD | Official Trailer (2026)"
  },
  "yeh-prem-mol-liya-85304": {
    "youtubeId": "vdhNar4uxm4",
    "videoTitle": "Yeh Prem Mol Liya – Official Trailer | Ayushmann, Sharvari, Sooraj Barjatya | Himesh Reshammiya"
  },
  "ghost-soldier-81847": {
    "youtubeId": "l0pTZqZWs-c",
    "videoTitle": "GHOST SOLDIER - Official Trailer | (4K) Starring Jim Caviezel"
  },
  "how-to-rob-a-bank-80290": {
    "youtubeId": "ORxw68y3lyw",
    "videoTitle": "How To Rob A Bank | Official Trailer"
  },
  "violent-night-2-77282": {
    "youtubeId": "FmM2giDwLAE",
    "videoTitle": "Violent Night 2 | Official Trailer"
  },
  "behemoth-84505": {
    "youtubeId": "fvXGLTt5zWw",
    "videoTitle": "BEHEMOTH | Official Trailer | EDF"
  },
  "spider-man-brand-new-brand-new-day-85698": {
    "youtubeId": "3PzKNC1jqkI",
    "videoTitle": "SPIDER-MAN: BRAND NEW DAY - Official Trailer (English) | Exclusively In Cinemas 31 July"
  },
  "zero-a-d-the-birth-of-christ-early-access-event-85376": {
    "youtubeId": "JpZ7y72u-c8",
    "videoTitle": "Zero A.D.: The Birth of Christ | Official Trailer | In Theaters Dec 11 | Angel"
  },
  "zero-a-d-the-birth-of-christ-79935": {
    "youtubeId": "JpZ7y72u-c8",
    "videoTitle": "Zero A.D.: The Birth of Christ | Official Trailer | In Theaters Dec 11 | Angel"
  },
  "prince-3121-las-vegas-live-85597": {
    "youtubeId": "n-jjBRPrzJY",
    "videoTitle": "Prince: 3121 Las Vegas Live - Official Trailer"
  },
  "above-the-below-83952": {
    "youtubeId": "LGHzkP93iJw",
    "videoTitle": "Above the Below  | Official Trailer | STUDIOCANAL"
  },
  "elsinore-84636": {
    "youtubeId": "SzopCeFAWF0",
    "videoTitle": "ELSINORE - Official Trailer [HD] - Only In Theaters November"
  },
  "flavia-girl-detective-84118": {
    "youtubeId": "sT_hfKSpfy4",
    "videoTitle": "FLAVIA: GIRL DETECTIVE | Official Trailer HD"
  },
  "the-departed-20th-anniversary-85630": {
    "youtubeId": "r-MiSNsCdQ4",
    "videoTitle": "The Departed | 4K Ultra HD Official Trailer | Warner Bros. Entertainment"
  },
  "the-gallerist-85318": {
    "youtubeId": "2ZW9QDB_PHA",
    "videoTitle": "The Gallerist | Official: Trailer | In Theaters December 4"
  },
  "romeo-juliet-30th-anniversary-85538": {
    "youtubeId": "HLOfwe_0YsA",
    "videoTitle": "Juliet & Romeo | Official Trailer | In Theaters May 9"
  },
  "the-maltese-falcon-85th-anniversary-82779": {
    "youtubeId": "Yv-BPuqhW9U",
    "videoTitle": "The Maltese Falcon | 4K Trailer | Warner Bros. Entertainment"
  },
  "gotta-have-faith-george-michael-imax-early-access-85337": {
    "youtubeId": "DcSU7zvWUuU",
    "videoTitle": "George Michael: The Faith Tour | Official Trailer"
  },
  "violent-night-2-sensory-friendly-screening-85178": {
    "youtubeId": "FmM2giDwLAE",
    "videoTitle": "Violent Night 2 | Official Trailer"
  },
  "george-michael-the-faith-tour-84602": {
    "youtubeId": "DcSU7zvWUuU",
    "videoTitle": "George Michael: The Faith Tour | Official Trailer"
  },
  "ink-84741": {
    "youtubeId": "IdIaiqvtUCw",
    "videoTitle": "INK | Official Trailer | Netflix"
  },
  "project-hail-mary-re26-85592": {
    "youtubeId": "m08TxIsFTRI",
    "videoTitle": "Project Hail Mary - Official Trailer"
  },
  "the-holiday-20th-anniversary-85358": {
    "youtubeId": "JhIwpmslObY",
    "videoTitle": "Fraggle Rock: A Holiday Gift — Official Trailer | Apple TV"
  },
  "the-odyssey-85695": {
    "youtubeId": "Mzw2ttJD2qQ",
    "videoTitle": "The Odyssey | Official Trailer"
  },
  "disney-s-hexed-sensory-friendly-screening-85179": {
    "youtubeId": "KXO21xZdUaM",
    "videoTitle": "Disney's Hexed | Official Trailer"
  },
  "moulin-rouge-25th-anniversary-85529": {
    "youtubeId": "2PpgPxjzbkA",
    "videoTitle": "Moulin Rouge | #TBT Trailer | 20th Century FOX"
  },
  "mars-attacks-30th-anniversary-85659": {
    "youtubeId": "NzC5qlbSNAs",
    "videoTitle": "Mars Attacks! - Official Trailer (French Dubbed) - Jack Nicholson / Pierce Brosnan / Glenn Close"
  },
  "avengers-doomsday-70533": {
    "youtubeId": "irVNGjRFZGk",
    "videoTitle": "Avengers: Doomsday | Official Trailer | In Theaters December 18"
  },
  "avengers-doomsday-private-theatre-rental-84902": {
    "youtubeId": "irVNGjRFZGk",
    "videoTitle": "Avengers: Doomsday | Official Trailer | In Theaters December 18"
  },
  "dune-part-three-insider-screenings-84768": {
    "youtubeId": "NdvqHc56lE0",
    "videoTitle": "Dune: Part Three | Official Trailer"
  },
  "dune-part-three-77032": {
    "youtubeId": "NdvqHc56lE0",
    "videoTitle": "Dune: Part Three | Official Trailer"
  },
  "dune-part-three-private-theatre-rental-84899": {
    "youtubeId": "NdvqHc56lE0",
    "videoTitle": "Dune: Part Three | Official Trailer"
  },
  "it-s-a-wonderful-life-80th-anniversary-82788": {
    "youtubeId": "iLR3gZrU2Xo",
    "videoTitle": "IT'S A WONDERFUL LIFE | Official Trailer | Paramount Movies"
  },
  "avengers-doomsday-reald-3d-fan-event-84722": {
    "youtubeId": "irVNGjRFZGk",
    "videoTitle": "Avengers: Doomsday | Official Trailer | In Theaters December 18"
  },
  "the-angry-birds-movie-3-79467": {
    "youtubeId": "FjYzudbOzlY",
    "videoTitle": "The Angry Birds Movie 3 | Official Trailer 2 (2026 Movie)"
  },
  "jumanji-open-world-78614": {
    "youtubeId": "zhApeaHMvfs",
    "videoTitle": "JUMANJI: OPEN WORLD - Official Trailer (4K)"
  },
  "werwulf-79305": {
    "youtubeId": "cmjpadVj-Vk",
    "videoTitle": "WERWULF - Official Trailer [HD] - Only In Theaters This Christmas"
  },
  "mr-irrelevant-82875": {
    "youtubeId": "cwVE1qf6Ixs",
    "videoTitle": "Mr. Irrelevant | Official Trailer (2026 Movie) - David Corenswet, Isabel May"
  },
  "artificial-85018": {
    "youtubeId": "ufeJbTNq-BI",
    "videoTitle": "Artificial - Official Trailer - In Select Theaters Christmas Day, Everywhere January 8"
  },
  "pendulum-82510": {
    "youtubeId": "0z9o6EP6wvw",
    "videoTitle": "Pendulum | Official Trailer (HD) | Vertical"
  },
  "children-of-blood-and-bone-79095": {
    "youtubeId": "HnWvg90lQt8",
    "videoTitle": "Children of Blood and Bone | Official Trailer (2027) - Thuso Mbedu, Damson Idris, Amandla Stenberg"
  },
  "the-beekeeper-2-82697": {
    "youtubeId": "5HK3wimDxBI",
    "videoTitle": "The Beekeeper 2 | Official Teaser Trailer"
  },
  "remain-80301": {
    "youtubeId": "Fso81Ypg9T4",
    "videoTitle": "Remain | Official Trailer"
  },
  "ice-age-boiling-point-78770": {
    "youtubeId": "5jpe6-vADfk",
    "videoTitle": "Ice Age: Boiling Point | Official Trailer | In Theaters February 5, 2027"
  },
  "karoshi-84178": {
    "youtubeId": "jQHoAsDcjVU",
    "videoTitle": "Karōshi (2027) Official Trailer - Teo Yoo, Isabel May, Giancarlo Esposito, Cynthia Erivo"
  },
  "narnia-the-magician-s-nephew-83830": {
    "youtubeId": "gDJ-ini7fF0",
    "videoTitle": "NARNIA: THE MAGICIAN’S NEPHEW | Official Trailer | Netflix"
  },
  "k-pop-the-debut-80942": {
    "youtubeId": "_eco9F8FXK0",
    "videoTitle": "K-POP: THE DEBUT | Official Trailer (2027 Movie) 케이팝 슈퍼스타 | 공식 예고편 (2027 개봉작)"
  },
  "a-dogs-perfect-christmas-2026": {
    "youtubeId": "L18ih13Bf-U",
    "videoTitle": "A Dog’s Perfect Christmas | Official Trailer | Netflix"
  },
  "the-last-temptation-of-becky-2026": {
    "youtubeId": "aQrxHLuqJCk",
    "videoTitle": "The Last Temptation of Becky | Official Trailer"
  },
  "trauma-or-monsters-all-2026": {
    "youtubeId": "ASXDqENMnOA",
    "videoTitle": "Trauma Or, Monsters All | Official Trailer HD | November #horror #trailer"
  },
  "avedon-2026": {
    "youtubeId": "q5ZYcXzV1L0",
    "videoTitle": "Avedon | Official Trailer | Netflix"
  },
  "being-heumann-2026": {
    "youtubeId": "CQp2pUXLvJk",
    "videoTitle": "Being Heumann — Official Trailer | Apple TV"
  },
  "drummer-boy-2026": {
    "youtubeId": "rXaR4nXRvOY",
    "videoTitle": "DRUMMER BOY | Official Trailer | In Theaters Nov 6 | Angel"
  },
  "heated-rivalry-2026": {
    "youtubeId": "lKO26odltss",
    "videoTitle": "Heated Rivalry | Official Trailer | HBO Max"
  },
  "mouse-2026": {
    "youtubeId": "sfvh4VZsFuY",
    "videoTitle": "MOUSE Official Trailer | Sophie Okonedo, Katherine Mallen Kupferer | Independent Film Company"
  },
  "nuisance-bear-2026": {
    "youtubeId": "dL4lFKY8Cy4",
    "videoTitle": "NUISANCE BEAR | Official Trailer | Coming Soon"
  },
  "ramayana-2026": {
    "youtubeId": "1zip1rNaNYs",
    "videoTitle": "RAMAYANA - Official Trailer"
  },
  "scene-2026": {
    "youtubeId": "LM4ByXufv2w",
    "videoTitle": "Scene - Official Trailer | Suriya | Nazriya Nazim | Naslen | Sushin Shyam | Jithu Madhavan"
  },
  "the-12-dates-of-christmas-2026": {
    "youtubeId": "AGFqDK6CT0U",
    "videoTitle": "The 12 Dates of Christmas | Official Trailer | Hulu"
  },
  "confession-2026": {
    "youtubeId": "wSRkwijeNjs",
    "videoTitle": "The Confession | Official Trailer"
  },
  "the-gospel-of-christmas-2026": {
    "youtubeId": "lXh2rNl2wdQ",
    "videoTitle": "Tyler Perry’s The Gospel of Christmas | Official Trailer | Netflix"
  },
  "catch-a-killer-2026": {
    "youtubeId": "GkzU_UJJ5dA",
    "videoTitle": "To Catch A Killer - Official Trailer | Prime Video Naija"
  },
  "dead-of-night-2026": {
    "youtubeId": "zUFqKa2Sa3g",
    "videoTitle": "DEAD OF NIGHT Official Trailer"
  },
  "heartland-2026": {
    "youtubeId": "ziIz59enN1c",
    "videoTitle": "Heartland | Official Trailer | Netflix"
  },
  "space-cadet-2026": {
    "youtubeId": "6wL3evhiN5k",
    "videoTitle": "Space Cadet - Official Trailer | Prime Video"
  },
  "victorian-psycho-2026": {
    "youtubeId": "sDiFol_2j2I",
    "videoTitle": "Victorian Psycho | Official Trailer | Bleecker Street"
  },
  "dive-in-wonderland-2026": {
    "youtubeId": "9Wh6bMPSNJI",
    "videoTitle": "DIVE IN WONDERLAND | Official Trailer | In Cinemas November 19, 2026"
  },
  "guarding-stars-2026": {
    "youtubeId": "mFvtVPMa5ak",
    "videoTitle": "Guarding Stars | Leighton Meester & Jared Padalecki | Official Trailer | Netflix"
  },
  "madden-2026": {
    "youtubeId": "xzh7HzLXXpk",
    "videoTitle": "MADDEN - Official Trailer | Prime Video"
  },
  "ash-and-crayons-2026": {
    "youtubeId": "dBv1ftYVF-Q",
    "videoTitle": "ASH AND CRAYONS | Official Trailer | In Theaters November 20"
  },
  "best-pancakes-in-the-county-2026": {
    "youtubeId": "JQsr_JLAiq0",
    "videoTitle": "BEST PANCAKES IN THE COUNTY | Official Trailer | Feat. Nicolas Cage, Justin Long & Shelley Hennig"
  },
  "minotaur-2026": {
    "youtubeId": "hTHeFP0mcuk",
    "videoTitle": "MINOTAUR | Official Trailer | Only in Theaters This November"
  },
  "steps-2026": {
    "youtubeId": "tNV4i3BqUGY",
    "videoTitle": "STEPS | Official Trailer | Netflix"
  },
  "the-host-2026": {
    "youtubeId": "0Zq5fL6BQjw",
    "videoTitle": "The Host - Official Trailer | 4K Restoration in Theaters November 21 + 23 | Directed by Bong Joon Ho"
  },
  "the-vile-2026": {
    "youtubeId": "TEC7mhkKY90",
    "videoTitle": "THE VILE | Official Trailer HD | Coming Soon #horror #movie"
  },
  "clashing-through-the-snow-2026": {
    "youtubeId": "nOyT9RkGRn4",
    "videoTitle": "Clashing Through The Snow - Official Trailer | Prime Video"
  },
  "all-of-a-sudden-2026": {
    "youtubeId": "2AxtdPvDojA",
    "videoTitle": "All of a Sudden - Official Trailer - In Theaters November"
  },
  "way-of-the-warrior-kid-2026": {
    "youtubeId": "R1ECMLrwDYQ",
    "videoTitle": "Way of the Warrior Kid — Official Trailer | Apple TV"
  },
  "in-waves-2026": {
    "youtubeId": "pzg0OkKku2M",
    "videoTitle": "In Waves | Official Trailer | Netflix"
  },
  "tangles-2026": {
    "youtubeId": "mdGrH_f4wJw",
    "videoTitle": "Tangles | Teaser Trailer | Feat. Julia Louis-Dreyfus & Abbi Jacobson | Independent Film Company"
  },
  "in-a-holidaze-2026": {
    "youtubeId": "5f1H5Rk9l4o",
    "videoTitle": "In a Holidaze | Official Trailer | Netflix"
  },
  "the-man-with-the-bag-2026": {
    "youtubeId": "PEVkJHLq4rQ",
    "videoTitle": "The Man with the Bag - Official Trailer | Prime Video"
  },
  "eternal-return-2026": {
    "youtubeId": "2iIBYPng3uI",
    "videoTitle": "Eternal Return | Official Trailer"
  },
  "flavia-2026": {
    "youtubeId": "IXZMB2cSnls",
    "videoTitle": "Flavia | Official Trailer | Sky Cinema"
  },
  "game-2026": {
    "youtubeId": "lYXtL5TreOE",
    "videoTitle": "The Hunger Games: Sunrise on the Reaping (2026) Official Trailer 2 - Joseph Zada"
  },
  "games-we-play-2026": {
    "youtubeId": "jnhZsU34bX0",
    "videoTitle": "Games We Play | Official Trailer (HD)"
  },
  "ray-gunn-2026": {
    "youtubeId": "VL-xjzQFWsY",
    "videoTitle": "Ray Gunn | Official Trailer | Netflix"
  },
  "tender-loving-care-2026": {
    "youtubeId": "-CDgxJgiQY4",
    "videoTitle": "Tender Loving Care | Official Trailer | Bleecker Street"
  },
  "the-fox-2026": {
    "youtubeId": "eN1jw4htGog",
    "videoTitle": "THE FOX | Official Trailer"
  },
  "the-patient-2026": {
    "youtubeId": "NndUnyXdLWA",
    "videoTitle": "THE PATIENT - Official Trailer"
  },
  "bad-day-2026": {
    "youtubeId": "zHSYXDLH4io",
    "videoTitle": "Bad Day | Cameron Diaz | Official Trailer | Netflix"
  },
  "bedford-park-2026": {
    "youtubeId": "_PrkTyDG5gA",
    "videoTitle": "BEDFORD PARK | Starring Moon Choi & Son Sukku 최희서 손석구 | Official Trailer (2027)"
  },
  "clarissa-2026": {
    "youtubeId": "sJAqmdXaM8U",
    "videoTitle": "Clarissa - Official Trailer - In Select Theaters December"
  },
  "killing-castro-2026": {
    "youtubeId": "cal1RfsmHUI",
    "videoTitle": "Killing Castro (2026) Official Trailer - Diego Boneta, Xolo Maridueña, KiKi Layne and Al Pacino"
  },
  "rose-2026": {
    "youtubeId": "KrmkNoxS6t4",
    "videoTitle": "ROSE | Official Trailer | Only in Theaters December 11"
  },
  "give-me-some-sugah-2026": {
    "youtubeId": "tLdpJLVaVRQ",
    "videoTitle": "GIVE ME SOME SUGAH | Official Trailer | Netflix"
  },
  "coward-2026": {
    "youtubeId": "wF_pSyIW8I0",
    "videoTitle": "COWARD | Official Trailer | Only in Theaters This December"
  },
  "look-back-2026": {
    "youtubeId": "wkRR2VUsWfU",
    "videoTitle": "Look Back - Official Trailer | Prime Video"
  },
  "hurricanna-2027": {
    "youtubeId": "tsDfE5toccI",
    "videoTitle": "HURRICANNA | Official Trailer | In Theaters January 8"
  },
  "the-liberation-2027": {
    "youtubeId": "L3FUDA_I-BQ",
    "videoTitle": "The Liberation | Official Trailer | Bleecker Street"
  },
  "american-dollhouse-2027": {
    "youtubeId": "z1WqvHQP75k",
    "videoTitle": "American Dollhouse | Official Trailer HD | January #horror #movie"
  },
  "bunker-2027": {
    "youtubeId": "fdkwGvMB5zQ",
    "videoTitle": "BUNKER | Starring Javier Bardem & Penélope Cruz | Official US Trailer (2027)"
  },
  "fing-2027": {
    "youtubeId": "_WJ7rBaAC_Y",
    "videoTitle": "Fing! | Official Trailer | In Theaters Jan 15 | Taika Waititi, Iona Bell | Angel"
  },
  "river-2027": {
    "youtubeId": "ox8lEnsxDag",
    "videoTitle": "River | Official Trailer"
  },
  "a-long-winter-2027": {
    "youtubeId": "MpIwPydkWac",
    "videoTitle": "A LONG WINTER | Official Trailer | Coming Soon"
  },
  "lords-of-war-2027": {
    "youtubeId": "6ANmtY7Xtwg",
    "videoTitle": "Lords of War | Official Teaser #1 (HD) | Vertical"
  },
  "the-third-parent-2027": {
    "youtubeId": "GswlzDxeC1g",
    "videoTitle": "The Third Parent | Official Teaser | Bleecker Street"
  },
  "drag-2027": {
    "youtubeId": "c8nUxziusk4",
    "videoTitle": "DRAG | OFFICIAL TRAILER | In Theaters January 29"
  },
  "maserati-the-brothers-2027": {
    "youtubeId": "ISYAoVc2f_4",
    "videoTitle": "Maserati: The Brothers | Official Trailer | In Theaters January 29"
  },
  "slayground-2027": {
    "youtubeId": "WgLZZ6f0fH8",
    "videoTitle": "SLAYGROUND | Official Trailer (2027)"
  },
  "the-rescue-2027": {
    "youtubeId": "nzNYomSd5Ls",
    "videoTitle": "The Rescue | Official Trailer (2027 Movie) - Brandon Sklenar, Josh Lucas, Hassie Harrison"
  },
  "witch-on-the-holy-night-2027": {
    "youtubeId": "h0csZYaV-k0",
    "videoTitle": "Witch on the Holy Night | Official Trailer | Only in Theatres January 29"
  },
  "the-comeback-king-2027": {
    "youtubeId": "dlpxXcC8nPk",
    "videoTitle": "The Comeback King | Official Trailer"
  },
  "babies-2027": {
    "youtubeId": "e3HuD9Ehb_0",
    "videoTitle": "BABIES | Official Trailer | Netflix"
  },
  "cocomelon-the-movie-2027": {
    "youtubeId": "zz_CEwqZYn4",
    "videoTitle": "CoComelon: The Movie | Official Trailer"
  },
  "bad-lieutenant-tokyo-2027": {
    "youtubeId": "brkTgfdmztk",
    "videoTitle": "Bad Lieutenant: Tokyo - Official Teaser Trailer - Coming Soon"
  },
  "gatto-2027": {
    "youtubeId": "fq7Q-dtIZeM",
    "videoTitle": "Gatto | Official Trailer | In Theaters March 5, 2027"
  },
  "the-thomas-crown-affair-2027": {
    "youtubeId": "A643rogutGM",
    "videoTitle": "The Thomas Crown Affair | Official Trailer"
  },
  "the-exorcist-martyrs-2027": {
    "youtubeId": "iIEYfH-jg1Y",
    "videoTitle": "The Exorcist: Martyrs | Official Trailer"
  },
  "sonic-the-hedgehog-4-2027": {
    "youtubeId": "YShjCIA9aXk",
    "videoTitle": "Sonic the Hedgehog 4 | Title Reveal (2027 Movie) - Jim Carrey, Ben Schwartz, Kristen Bell"
  },
  "the-nightingale-2027": {
    "youtubeId": "YuP8g_GQIgI",
    "videoTitle": "The Nightingale - Official Trailer I HD I IFC Films"
  },
  "day-drinker-2027": {
    "youtubeId": "bhKKR5He_Fo",
    "videoTitle": "Day Drinker (2027) Official Teaser – Johnny Depp, Madelyn Cline, and Penélope Cruz"
  },
  "godzilla-x-kong-supernova-2027": {
    "youtubeId": "pa3nW0EYYcQ",
    "videoTitle": "Godzilla x Kong: Supernova | Now in Production"
  },
  "the-surgeon-2027": {
    "youtubeId": "Fft5igeEIEM",
    "videoTitle": "The Surgeon's Cut | Official Trailer | Netflix"
  },
  "boys-for-life-2027": {
    "youtubeId": "R228yPrwqTo",
    "videoTitle": "BAD BOYS FOR LIFE - Official Trailer #2 (HD)"
  },
  "the-trip-to-the-northern-lights-2027": {
    "youtubeId": "o-JMXoTa1Ag",
    "videoTitle": "The Trip to the Northern Lights | Official Trailer | Steve Coogan & Rob Brydon"
  },
  "chasing-summer-2027": {
    "youtubeId": "wSkq4ZmAsHo",
    "videoTitle": "Sundance 2026: Iliza Shlesinger, Tom Welling and more with ‘Chasing Summer’"
  },
  "not-alone-2027": {
    "youtubeId": "wtUdmUTNbO4",
    "videoTitle": "Not Alone | Official Teaser Trailer"
  },
  "spaceballs-the-new-one-2027": {
    "youtubeId": "efpL1E_fI3E",
    "videoTitle": "Spaceballs: The New One"
  },
  "star-wars-starfighter-2027": {
    "youtubeId": "cHshDTLO_0k",
    "videoTitle": "Star Wars: Starfighter | Teaser Trailer | In Theatres May 28, 2027"
  },
  "shrek-5-2027": {
    "youtubeId": "Swiz1XyfhcI",
    "videoTitle": "Shrek 5 | Official Teaser Trailer"
  },
  "lyra-screen-unseen-december-14-85614": {
    "youtubeId": "linwtR9SKNo",
    "videoTitle": "Lyra Cinemas Screen Unseen"
  },
  "lyra-scream-unseen-december-21-85615": {
    "youtubeId": "linwtR9SKNo",
    "videoTitle": "Lyra Cinemas Screen Unseen"
  },
  "diary-of-a-wimpy-kid-christmas-the-getaway-2026": {
    "youtubeId": "4e5FPofsfDw",
    "videoTitle": "Diary of a Wimpy Kid Christmas: The Getaway: Trailer | Disney+ PH"
  }
};

const ratings: Record<string, RatingRecord> = {
  "disney-s-hexed-72478": {
    "official": "PG",
    "clone": "PG",
    "reason": "action and some rude humor"
  },
  "focker-in-law-79564": {
    "official": "PG13",
    "clone": "PG13",
    "reason": "strong language, and suggestive references"
  },
  "the-further-mis-adventures-of-cliff-booth-84204": {
    "official": "R",
    "clone": "R",
    "reason": "some strong/disturbing violence, bloody images, pervasive language, sexual content, nudity and drug use"
  },
  "hunger-games-sunrise-on-the-reaping-77249": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "hunger-games-sunrise-on-the-reaping-sensory-friendly-screening-85176": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "i-play-rocky-82739": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "hershey-83726": {
    "official": "PG",
    "clone": "PG",
    "reason": "some thematic elements and brief language"
  },
  "ebenezer-81938": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "paper-tiger-84308": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "club-kid-84493": {
    "official": "R",
    "clone": "R",
    "reason": "drug content throughout, strong sexual content, brief graphic nudity, and language throughout"
  },
  "the-cat-in-the-hat-76536": {
    "official": null,
    "clone": "PG",
    "reason": ""
  },
  "godzilla-minus-zero-82570": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "wild-horse-nine-82937": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "bitter-christmas-84564": {
    "official": "R",
    "clone": "R",
    "reason": "some sexual material and language"
  },
  "you-can-see-everything-85142": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "wildwood-82629": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "yeh-prem-mol-liya-85304": {
    "official": null,
    "clone": "NR",
    "reason": ""
  },
  "ghost-soldier-81847": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "private-theatre-rental-65421": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "how-to-rob-a-bank-80290": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "violent-night-2-77282": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "behemoth-84505": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "spider-man-brand-new-brand-new-day-85698": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "zero-a-d-the-birth-of-christ-early-access-event-85376": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "zero-a-d-the-birth-of-christ-79935": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "rbo-nutcracker-2026-85431": {
    "official": null,
    "clone": "NR",
    "reason": ""
  },
  "prince-3121-las-vegas-live-85597": {
    "official": null,
    "clone": "NR",
    "reason": ""
  },
  "above-the-below-83952": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "elsinore-84636": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "flavia-girl-detective-84118": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "josephine-84880": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "november-1963-83683": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "the-departed-20th-anniversary-85630": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "the-gallerist-85318": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "romeo-juliet-30th-anniversary-85538": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "the-maltese-falcon-85th-anniversary-82779": {
    "official": null,
    "clone": "NR",
    "reason": ""
  },
  "gotta-have-faith-george-michael-imax-early-access-85337": {
    "official": null,
    "clone": "NR",
    "reason": ""
  },
  "violent-night-2-sensory-friendly-screening-85178": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "george-michael-the-faith-tour-84602": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "ink-84741": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "project-hail-mary-re26-85592": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "the-holiday-20th-anniversary-85358": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "the-odyssey-85695": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "disney-s-hexed-sensory-friendly-screening-85179": {
    "official": "PG",
    "clone": "PG",
    "reason": "action and some rude humor"
  },
  "moulin-rouge-25th-anniversary-85529": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "andre-rieu-s-2026-christmas-concert-let-it-snow-85107": {
    "official": null,
    "clone": "NR",
    "reason": ""
  },
  "mars-attacks-30th-anniversary-85659": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "crunchyroll-anime-nights-sneak-peek-december-26-85660": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "lyra-screen-unseen-december-14-85614": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "avengers-doomsday-70533": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "avengers-doomsday-private-theatre-rental-84902": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "dune-part-three-insider-screenings-84768": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "dune-part-three-77032": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "dune-part-three-private-theatre-rental-84899": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "it-s-a-wonderful-life-80th-anniversary-82788": {
    "official": null,
    "clone": "PG",
    "reason": ""
  },
  "avengers-doomsday-reald-3d-fan-event-84722": {
    "official": null,
    "clone": "PG13",
    "reason": ""
  },
  "lyra-scream-unseen-december-21-85615": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "the-angry-birds-movie-3-79467": {
    "official": null,
    "clone": "PG",
    "reason": ""
  },
  "jumanji-open-world-78614": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "werwulf-79305": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "mr-irrelevant-82875": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "artificial-85018": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "pendulum-82510": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "children-of-blood-and-bone-79095": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-beekeeper-2-82697": {
    "official": null,
    "clone": "R",
    "reason": ""
  },
  "remain-80301": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "ice-age-boiling-point-78770": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "karoshi-84178": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "narnia-the-magician-s-nephew-83830": {
    "official": null,
    "clone": "PG",
    "reason": ""
  },
  "k-pop-the-debut-80942": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-irregular-at-magic-high-school-the-movie-yotsuba-succession-arc-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-holiday-hitman-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "a-dogs-perfect-christmas-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-last-temptation-of-becky-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "trauma-or-monsters-all-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "avedon-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "being-heumann-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "drummer-boy-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "heated-rivalry-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "jimmy-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "mouse-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "nuisance-bear-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "paradise-lost-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "ramayana-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "scene-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "soul-patrol-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-12-dates-of-christmas-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "zi-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "loves-company-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "confession-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-gospel-of-christmas-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "catch-a-killer-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "dead-of-night-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "god-with-us-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "gondhal-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "heartland-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "orfeo-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "quarter-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "search-party-wheres-pawpaw-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "space-cadet-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "victorian-psycho-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "threeasfour-full-circle-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "dive-in-wonderland-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-optimist-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "guarding-stars-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "madden-2026": {
    "official": "R",
    "clone": null,
    "reason": "language throughout"
  },
  "a-man-walks-down-the-street-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "after-this-death-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "ash-and-crayons-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "best-pancakes-in-the-county-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "minotaur-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "steps-2026": {
    "official": "PG",
    "clone": null,
    "reason": "action, thematic elements, rude humor and brief suggestive material"
  },
  "the-host-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-vile-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "clashing-through-the-snow-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "california-scenario-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "all-of-a-sudden-2026": {
    "official": "PG13",
    "clone": null,
    "reason": "smoking"
  },
  "way-of-the-warrior-kid-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "in-waves-2026": {
    "official": "PG13",
    "clone": null,
    "reason": "thematic material, nudity including a full nude image, and some language"
  },
  "mysaa-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "tangles-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "a-fox-under-a-pink-moon-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "in-a-holidaze-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-man-with-the-bag-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "diary-of-a-wimpy-kid-christmas-the-getaway-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "eternal-return-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "flavia-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "game-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "games-we-play-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "gods-dont-give-gifts-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "ray-gunn-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "tender-loving-care-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-fox-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-friends-house-is-here-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-patient-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "bad-day-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "bedford-park-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "clarissa-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "killing-castro-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "rose-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "give-me-some-sugah-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "coward-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "look-back-2026": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "light-pillar-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "billy-knight-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "everybody-digs-bill-evans-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "hurricanna-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-liberation-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "american-dollhouse-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "bunker-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "fing-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "river-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-take-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "a-long-winter-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "air-bud-returns-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "animal-friends-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "lords-of-war-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-panic-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-third-parent-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "imaginal-disk-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "drag-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "maserati-the-brothers-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "slayground-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-rescue-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "witch-on-the-holy-night-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "lice-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-comeback-king-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "trial-of-hein-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "ghosted-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "in-a-violent-nature-2-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "wishful-thinking-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "babies-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "cocomelon-the-movie-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "fight-for-84-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-mark-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "wife-dog-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "live-like-that-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-revenge-of-la-llorona-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "bad-lieutenant-tokyo-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "gatto-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-thomas-crown-affair-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "wind-of-change-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-chosen-crucifixion-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-exorcist-martyrs-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "fauzi-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "sonic-the-hedgehog-4-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-nightingale-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "wolf-creek-legacy-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "day-drinker-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "godzilla-x-kong-supernova-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-saviors-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "play-house-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-surgeon-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "boys-for-life-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "panic-carefully-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-trip-to-the-northern-lights-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "chasing-summer-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "monitor-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "not-alone-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "a-place-in-hell-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "family-movie-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "spaceballs-the-new-one-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "one-second-after-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-legend-of-zelda-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-resurrection-of-the-christ-part-one-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "anything-but-ghosts-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "beach-read-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "f-a-s-t-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "bad-fairies-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-catch-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "star-wars-starfighter-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "john-rambo-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "skeletons-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "how-to-train-your-dragon-2-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "possession-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "spider-man-beyond-the-spider-verse-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-hole-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "cliffhanger-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "shrek-5-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  },
  "the-summer-i-turned-pretty-the-movie-2027": {
    "official": null,
    "clone": null,
    "reason": ""
  }
};

function asRating(value: string | null): Rating | null {
  if (!value) return null;
  if (value === "PG13" || value === "PG-13") return "PG-13";
  if (value === "G" || value === "PG" || value === "R" || value === "NR") return value;
  return null;
}

function recordFor(movie: { slug: string; id: string }): RatingRecord | undefined {
  return ratings[`${movie.slug}-${movie.id}`] ?? ratings[movie.slug];
}

export function trailerFor(movie: { slug: string; id: string }): TrailerInfo | undefined {
  return trailers[`${movie.slug}-${movie.id}`] ?? trailers[movie.slug];
}

export function ratingFor(movie: { slug: string; id: string; rating: Rating }): { rating: Rating; unconfirmed: boolean; note: string } {
  const rec = recordFor(movie);
  const official = asRating(rec?.official ?? null);
  if (official) {
    return { rating: official, unconfirmed: false, note: rec?.reason ? `CARA: ${rec.reason}` : "" };
  }
  const clone = asRating(rec?.clone ?? null);
  if (clone && clone !== "NR") {
    return {
      rating: clone,
      unconfirmed: true,
      note: "This listing rating is unconfirmed. It was already stored on the local catalogue and was not confirmed on filmratings.com or Wikipedia.",
    };
  }
  return { rating: "NR", unconfirmed: false, note: "" };
}
