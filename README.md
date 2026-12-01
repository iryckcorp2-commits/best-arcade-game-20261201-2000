# best-arcade-game-20261201-2000

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/iryckcorp2-commits/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/iryckcorp2-commits/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

VOID RING is an original neon arena defender. You pilot a ship guarding a
reactor core at the center of the arena while void shards spiral in from the
edges. WASD or arrow keys move, the mouse aims, click or Space fires (Space
auto-aims at the nearest enemy, so the game is fully keyboard-playable too).
Kills build a combo multiplier up to x8, near-misses pay graze bonuses, and
waves escalate with four enemy kinds: dart chasers, splitters that break in
two, shooters from wave 3, and tank orbs from wave 4. You have 3 ships and
the core has 3 HP; a shard that reaches the core or hits your ship costs a
life, and the game-over screen names the cause and shows the final score.
Sounds are synthesized WebAudio beeps only. M mutes, P pauses, R restarts
instantly.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080 in desktop Chrome to play
```

The entry program is `main.ts` (Node, standard library only): it copies
`game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
