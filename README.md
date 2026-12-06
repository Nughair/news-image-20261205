# Saturday 5 December 2026 — The World in One Image

Entry for the make.fun bounty
[news-image-20261205](https://make.fun/c/news-image-20261205):
sum up the world's news of Saturday 5 December 2026 in one image.

[![Competition](https://make.fun/badge/news-image-20261205.svg)](https://make.fun/c/news-image-20261205)
[![Rank](https://make.fun/badge/news-image-20261205/Nughair/news-image-20261205/rank.svg)](https://make.fun/c/news-image-20261205)
[![Reward](https://make.fun/badge/news-image-20261205/Nughair/news-image-20261205/reward.svg)](https://make.fun/c/news-image-20261205)

## What the program does

`main.ts` (Node 22, built-ins only, no network) draws a newspaper
front page for Saturday 5 December 2026 onto a 1024x1024 canvas and
writes it as `entry.png` into `MAKEFUN_OUTPUT_DIR` (falling back to
the working directory). The drawing is fully deterministic: two runs
produce byte-identical output.

## The front page

- **Lead — Gambia votes.** Gambians choose a president by dropping a
  marble into their candidate's drum: Barrow (NPP) seeking a third
  term against Darboe (UDP), Bensouda (UNITE) and Touray, the first
  woman on a Gambian presidential ballot. A dotted world map marks
  the day's story locations, and the count update is printed beside
  it: counting Sunday, Barrow leads on about 50% with two-thirds of
  results in, no winner declared.

- **Fort Hood, Texas.** Nidal Hasan was executed by firing squad at
  1:17 p.m. CT on Saturday — the first US military execution since
  1961, and the first by firing squad since World War II. He killed
  13 people at Fort Hood in 2009.
- **Riyadh.** A Houthi ballistic missile and drone were shot down
  over Riyadh before dawn on Saturday, the third night of attacks in
  a row (Reuters).
- **Fujian, China.** The death toll from the Jikeng tunnel fire rose
  to 26, confirmed Saturday; the truck caught fire on Friday at
  23:50.
- **Reko Diq, Pakistan.** The hostage standoff at the Barrick gold
  mine continued on Saturday after the Friday-night attack: 5 dead,
  workers held, rescue under way.
- **Bitcoin.** The crash spilled into Saturday: $43,060 at 01:56 UTC,
  about $44.6k by morning, market value under $1tn. The break below
  $50k itself happened on Friday — the page says so.
- **Vandenberg.** SpaceX's Falcon 9 lifted off at 21:00 UTC on
  Saturday with the NROL-132 spy satellites; the NRO confirmed
  deployment the same evening.

A strip adds the day's observances (Hanukkah day 1, World Soil Day,
International Volunteer Day) and the Papua toll update (62, reported
Saturday, from the 3–4 December riots). A **DATE CHECK** box at the
foot of the page names the big stories that are *not* 5 December
news — the Friday F-16 crash at Hormuz, the Tunisia boat sinking,
Bitcoin under $50k, the RBI hike, the Abby Choi verdict and more —
each with its real date, so nothing on the page passes off an
earlier day's news as Saturday's.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=/output node main.ts   # writes /output/entry.png
```

With no environment set it writes `entry.png` into the current
directory. Output is a 1024x1024 PNG, well under the 1 MiB limit.

## License

MIT — see `LICENSE`.
