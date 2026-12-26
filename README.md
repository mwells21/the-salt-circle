# The Salt Circle

A playable, one-battle prologue for Fire Emblem: The Sacred Stones (US).

Aurora and Amber summon Barca, an ancient minotaur, through a volunteer named Damion. When the circle fails, Misty flees into the woods. Seth and his squire Cade must protect her from three Revenants.

## Kiran and Reserves edition

Kiran replaces Damion in this edition. The five original allies fight the prologue while 39 recruits wait in reserve. Start a new game on Normal, then use **Preparations > Pick Units** in Chapter 1 to choose up to six units. Chapters 2 and 3 also have preparation screens.

Use Node.js 22.16 or newer. Apply the [Sacred Heroes UPS patch](https://github.com/AisuruSenka/FE8_Sacred_Heroes) to a separate copy of the clean US game. Keep the clean original for the first argument. The builder verifies both inputs and requires a fresh output filename.

```sh
node build-heroes.cjs "clean.gba" "Sacred Heroes.gba" "Kiran and Reserves.gba"
```

The expected Sacred Heroes ROM SHA-1 is `6697fc6130a1844b25ba79689cef8488a1375bb3`. See the [Sacred Heroes credits](https://github.com/AisuruSenka/FE8_Sacred_Heroes/blob/HEAD/CREDITS.txt) for the imported characters and artwork. Some classes and map sprites are adapted to the original engine. The Sacred Heroes skill system is omitted.

## Play the original edition

1. Start with your own clean US copy of The Sacred Stones. The expected SHA-1 is `c25b145e37456171ada4b0d440bf88a19f4d509f`.
2. Apply [The Salt Circle.ups](The%20Salt%20Circle.ups) to a copy using a UPS patcher, or build from source below.
3. Open the patched GBA file in [mGBA](https://mgba.io/). Select **New Game > Normal**. The original title screen and chapter card still appear. Once the two witches appear, use A to advance the dialogue. Start skips scenes.

Defeat all three Revenants. Try moving Seth two squares right to shield Misty while the witches attack from a distance. The custom story ends at the save screen after the forest conversation. Later chapters retain the original story and may behave differently because characters share data across chapters.

## Build and edit

Use Node.js 22.16 or newer. No packages are required. From the repository directory, run

```sh
node build.cjs "path/to/clean.gba" "Practice.gba" "Practice.ups"
```

Choose fresh output names. The script checks the base ROM, writes dialogue, portraits, units, map and events, then verifies the UPS patch against the generated ROM. It refuses to overwrite files. The original game and emulator are not included.

For a first edit, change the dialogue in `scene(0x903, ...)`. A leading `<` or `>` selects the speaker. Use `|` for a line break. Keep lines short and test them in the emulator.

## Credits

Unofficial fan project. The portraits use recolored artwork from the player's copy of the game. [Fire Emblem Universe's FE8U project](https://github.com/FireEmblemUniverse/fireemblem8u) helped identify the original event and unit data.
