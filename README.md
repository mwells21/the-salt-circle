# The Salt Circle

## Included saves

The [saves folder](saves/) contains mGBA battery save snapshots for Valni, Dragonstone and the original edition. With mGBA closed, back up your existing save, then copy the matching .sav into your save directory. Its filename must match the game filename except for the extension. Open the game and choose Continue if a saved game is available. The older Dragonstone snapshot is for its original build.

## Tower of Valni

Open The Salt Circle - Valni.gba in mGBA and select **New Game > Normal**. Use a fresh save. After the original title screen, the prologue opens with **A Beast Awakens**. Press A to advance dialogue or Start to skip scenes.

Ashley, Aurora and Amber start at level 3 and meet two random allies in the forest on each new game. One is a level 12 veteran with stronger stats and the other starts at level 6. Both come from the tower pool and cannot join again. The draw uses input timing, so identical replay inputs can produce the same team.

Defeat the three undead. Gabriel sends Bishop Elin to heal the party before Floor 1. Use **Preparations > Pick Units** to deploy up to eight allies. Defeat all enemies on each floor, including its named boss.

Everyone joins with a Class Stone. Select **Item > Class Stone > Use** on an eligible unpromoted character at level 10 or higher. This uses the Master Seal rules. Special classes like Ashley's Manakete and already promoted allies can trade their stones.

New games start with 1,000 gold. Each of the five starting allies receives a random bonus item, and Supply starts with 10 random rare items. Clear a tower floor to receive 5 more rare items in Supply, even after recruiting everyone. These are in addition to normal party rewards. Full Supply converts each overflow item to 500 gold. Repeats are possible.

The rare pool includes permanent stat boosters, shields, Dragonstones, White Gems, Brave weapons, advanced magic and staves. At preparations, choose **Items > a character > Supply**.

Two randomly selected promoted hunters enter each floor after deployment. Gabriel, Maeve, Gunnthra, Helbindi, Heidr, Lif, Anna and Veronica can appear. The enemy copies have separate IDs from your recruits. They pursue or attack from the first enemy phase. A suspended battle from an older build gets hunters on the next floor start.

Select a unit, confirm its position and choose **Armory** to shop during battle. The Armory also opens from Items during preparations. Stock includes four staples and twelve rotating offers, including weapons, magic, staves, equipment and stat boosters. Reopening the shop on the same turn keeps the same offers. The normal preparation surcharge applies.

Combat and staff actions earn 20% more XP, rounded to the nearest point and capped at 100 per award.

Each victory adds one random ally from a pool of 16 original characters and 16 Sacred Heroes, without repeats. Every living ally gets an item, including the newcomer and anyone on the bench. Full packs send rewards to the convoy. If both are full, you get 500 gold instead.

Defeat Barca on Floor 8 to rescue Kiran. Save to climb again with your party. Once all 32 recruits have joined, only item rewards continue.

Build with the same two inputs described below. The checked-in tower-rewards.hex contains the assembled Thumb code from tower-rewards.s. The hunter and armory routines are precompiled in tower-extra.json. After editing tower-extra.c, run `python3 compile-extra.py` with clang available before rebuilding.

```sh
node build-heroes.cjs "clean.gba" "Sacred Heroes.gba" "The Salt Circle - Valni.gba" --tower
```

## Original single battle

Aurora and Amber summon Barca, an ancient minotaur, through a volunteer named Damion. When the circle fails, Ashley flees into the woods. Seth and his squire Cade must protect her from three Revenants.

## Alternate three-chapter campaign

Kiran replaces Damion. Ashley has Myrrh's portrait, Manakete class, base stats, growths and Dragonstone. Elin, Wren and Gabriel join in sequence. Start a **new game on Normal** with a separate save file. Use **Preparations > Pick Units** before each chapter.

| Chapter | Slots | Objective |
| --- | ---: | --- |
| The Last Ferry | 6 | Visit the east house. The northwest house opens a third crossing and provides medicine here and in the abbey. |
| A Bell Without a Rope | 6 | Guard the upper central throne through six enemy phases. Visit a side throne to redirect one wave south a turn later. West closes after turn 2, east after turn 3. |
| The Tenth Heartbeat | 8 | Visit both guarded outer thrones, then the central throne. The left red lane deals 5 nonlethal damage after the first turn, then the right, alternating until their seals break. |

Use **Visit** after moving onto a target. The custom story ends at the Chapter 3 save. Later events use the original script and have not been adapted to the changed roster. The chapter design document describes the original plan. This edition uses a single Visit action for the beam, fixed red lanes, and dialogue for Barca's shadow.

Use Node.js 22.16 or newer. Apply the [Sacred Heroes UPS patch](https://github.com/AisuruSenka/FE8_Sacred_Heroes) to a separate copy of the clean US game. Keep the clean original for the first argument. The builder verifies both inputs and requires a fresh output filename.

```sh
node build-heroes.cjs "clean.gba" "Sacred Heroes.gba" "Chapters.gba"
```

The expected Sacred Heroes ROM SHA-1 is `6697fc6130a1844b25ba79689cef8488a1375bb3`. See the [Sacred Heroes credits](https://github.com/AisuruSenka/FE8_Sacred_Heroes/blob/HEAD/CREDITS.txt) for the imported characters and artwork. Some classes and map sprites are adapted to the original engine. The Sacred Heroes skill system is omitted.

## Play the original edition

1. Start with your own clean US copy of The Sacred Stones. The expected SHA-1 is `c25b145e37456171ada4b0d440bf88a19f4d509f`.
2. Apply [The Salt Circle.ups](The%20Salt%20Circle.ups) to a copy using a UPS patcher, or build from source below.
3. Open the patched GBA file in [mGBA](https://mgba.io/). Select **New Game > Normal**. The original title screen and chapter card still appear. Once the two witches appear, use A to advance the dialogue. Start skips scenes.

Defeat all three Revenants. Try moving Seth two squares right to shield Ashley while the witches attack from a distance. The custom story ends at the save screen after the forest conversation. Later chapters retain the original story and may behave differently because characters share data across chapters.

## Build and edit

Use Node.js 22.16 or newer. No packages are required. From the repository directory, run

```sh
node build.cjs "path/to/clean.gba" "Practice.gba" "Practice.ups"
```

Choose fresh output names. The script checks the base ROM, writes dialogue, portraits, units, map and events, then verifies the UPS patch against the generated ROM. It refuses to overwrite files. The original game and emulator are not included.

For a first edit, change the dialogue in `scene(0x903, ...)`. A leading `<` or `>` selects the speaker. Use `|` for a line break. Keep lines short and test them in the emulator.

## Credits

Unofficial fan project. The portraits use recolored artwork from the player's copy of the game. [Fire Emblem Universe's FE8U project](https://github.com/FireEmblemUniverse/fireemblem8u) helped identify the original event and unit data.
