# World News in One Page — Friday 4 December 2026

[![make.fun · news-image-20261204](https://make.fun/badge/news-image-20261204.svg)](https://make.fun/bounty/news-image-20261204?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204)
[![rank](https://make.fun/badge/news-image-20261204/Tkebun47/news-image-20261204-entry/rank.svg)](https://make.fun/bounty/news-image-20261204/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204)
[![reward](https://make.fun/badge/news-image-20261204/Tkebun47/news-image-20261204-entry/reward.svg)](https://make.fun/bounty/news-image-20261204?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204)

A one-page newspaper front page summing up the world's news of **Friday 4 December 2026** in a single 1024×1024 image. Every story was checked against real reporting; each story on the page carries the date it happened or was first reported.

![World News — Friday 4 December 2026](entry.png)

## The day's news on the page

1. **Kyiv mourns after deadly strikes (Ukraine, 4 Dec)** — Kyiv declared Friday 4 December a day of mourning after Russian strikes killed 13 people in the capital over 2–3 December; a strike on a shopping centre in the Obolon district killed four, and the German embassy was damaged. *Sources: Al Jazeera, BBC, Associated Press.*
2. **Nvidia chief grilled in Senate (USA, 3 Dec)** — The US Senate Banking Committee grilled Nvidia CEO Jensen Huang for three hours over AI chips reaching China; senators pressed him on his ties to an alleged Chinese spy and urged subpoenas of Nvidia's board. *Sources: USA Today, Morningstar/MarketWatch.*
3. **UAE quits Sudan peace group (Middle East, 3 Dec)** — The UAE withdrew from the US-led "Quad" mediating Sudan's civil war, effective immediately, citing a lack of full consensus on a ceasefire and a civilian-led transition; Sudan's foreign ministry welcomed the exit. *Sources: Associated Press, Al Jazeera.*
4. **Quake shakes central Türkiye (3 Dec)** — A magnitude 5.5 earthquake struck Çorum province, Türkiye, with tremors felt in Ankara; no deaths were reported, and a magnitude 3.8 aftershock followed. *Sources: Reuters, Xinhua.*
5. **Strongest El Niño on record (climate, 3 Dec)** — The UN's World Meteorological Organization warned the 2026–27 El Niño is the strongest ever recorded, set to peak in December–January and persist well into 2027. *Sources: WMO via AFP/France 24.*
6. **Sport · Chess (Geneva)** — Defending world champion D. Gukesh drew game 7 of the 2026 World Chess Championship against Javokhir Sindarov. *Source: Jagran Josh.*

## How to run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) draws the 1024×1024 PNG news poster from scratch (manual PNG encoder over `node:zlib`, built-in 5×7 bitmap font), writes it to `$MAKEFUN_OUTPUT_DIR/entry.png`, validates it back (PNG signature, chunk CRCs, IEND trailer, ≤ 1 MiB, ≤ 1024×1024) and prints its sha256. Running it twice writes byte-identical output. Full source list with links is in the build workspace (`SOURCES.md`).

## Entry

- Competition: [Sum up 4 December's world news in one image](https://make.fun/bounty/news-image-20261204)
- Entry by [@tukang-kebun](https://make.fun/r/85mwn9zn) — [make.fun referral](https://make.fun/r/85mwn9zn)
