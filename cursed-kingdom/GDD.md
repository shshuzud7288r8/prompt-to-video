# CURSED KINGDOM — Game Design Bible

> Dark Fantasy · Open World · Soulslike Action RPG · Third-Person
> This document is the full design vision. `index.html` + `game.js` in this
> folder are the playable **vertical slice** (Region 1 slice: one arena, one
> boss, core combat loop) built toward this vision.

---

## 1. Vision

A massive dark-fantasy open-world action RPG inspired by the challenging
combat and exploration of Elden Ring, with a completely original world, story,
characters, enemies, weapons, and bosses. The player awakens inside an ancient
tomb in a kingdom destroyed by a mysterious curse 700 years ago, without
memories, and must discover the truth behind the curse, defeat powerful
enemies, and decide the kingdom's fate.

**Pillars:** hostile-but-fair combat · mystery-driven exploration · world told
through documents, ruins and NPCs · player freedom over linearity.

---

## 2. Story

**Premise.** The Ash Kingdom once united seven realms under the Ember Throne.
When the last king tried to bind the Primordial Curse into his own blood to
achieve immortality, the ritual shattered the kingdom in a single night —
"the Long Dusk". 700 years later, the player character is drawn back to life
inside the Royal Tomb, carrying nothing but a rusted sword and a faint mark of
the curse on their chest.

**Core mystery.** Who performed the ritual, why it failed, and what the curse
truly is: a punishment, a prison… or a door.

**Structure.** 5 acts, 25 main quests, hidden storylines that re-contextualize
everything (the player's identity, the first king, the nature of the Flame).

---

## 3. Open World — Seven Regions

| # | Region | Environment | Signature Enemies | Exploration |
|---|--------|-------------|-------------------|-------------|
| 1 | **Ash Kingdom** | Abandoned villages, ruined castles, fields of grey ash, fallen knights | Ashen Knights, Crows of Dusk, Hollow Villagers | Tomb of Awakening, ruined capital, hidden catacombs |
| 2 | **Shadow Forest** | Perpetual twilight forest, giant roots, lantern-lit witch paths | Root Stalkers, Forest Wraiths, Giant Spiders | Witch's hut, sunken chapel, underground root maze |
| 3 | **Mountains of Giants** | Frozen peaks, blizzards, colossal bones half-buried in ice | Frost Knights, Ice Trolls, Giant Eagles | Frozen observatory, dragon graveyard, hot-spring shortcuts |
| 4 | **City of Blood** | Ancient ruined city of red stone, arenas, coliseums | Blood Gladiators, Executioners, Gargoyles | Grand colosseum (optional boss rush), execution pits, hidden vaults |
| 5 | **Kingdom of Fire** | Volcanic lands, lava rivers, scorched fortresses | Magma Beasts, Fire Salamanders, Ember Knights | Obsidian forge, lava-tube shortcuts, the Burning Library |
| 6 | **Forgotten Underground** | Subterranean civilization, crystal caverns, black lakes | Deep Dwellers, Crystal Golems, Blind Seers | The Drowned Archive, elder city, leviathan lake |
| 7 | **Throne of Darkness** | The source of the curse: inverted castle, black sky, time fractures | Curse-borne knights, Shadow Lords, Void spawn | The Clocktower of the Long Dusk, the Throne itself |

Every region has: unique environment art, enemies, secrets, music, weather
profile, and at least one legacy dungeon + 2 mini-dungeons.

---

## 4. Combat System

Challenging, responsive third-person combat. Rewards timing, positioning,
and player skill.

- **Light attacks** (fast chains, 2–3 hit combos per weapon class)
- **Heavy attacks** (charged; break guards, open criticals)
- **Dodge roll** with i-frames; sprint; jump attacks
- **Blocking** (stability per shield) and **parrying** (frame-tight, into critical)
- **Critical attacks** (riposte after parry/stance-break)
- **Weapon arts** — unique special abilities per weapon (e.g. "Cinder Wave")
- **Stamina management** — every action costs stamina; regen is punishable
- **Target lock-on** with soft camera and strafing
- **Status effects**: bleed, poison, frost, burn, curse buildup
- **Poise & stance**: heavy hits stagger; bosses have a stance meter → critical

## 5. Weapons & Upgrades

Classes: straight swords · greatswords · giant axes · spears · daggers · bows ·
magic staffs · shields (plus: twin blades, hammers, catalysts).

Each class: distinct animations, attack speed, damage, reach, stamina curve,
and at least one unique weapon art. 90+ hand-placed weapons; 25 are legendary
(named, with lore and unique arts).

**Upgrades:** reinforcement to +10 with Smithing Shards (region-tiered) at
bonfires/forges; infusions (fire, frost, blood, curse, magic); ashes of war to
swap weapon arts.

## 6. Character Progression

Five attributes (each with softcaps at 25 / 50):

| Attribute | Effect |
|-----------|--------|
| Strength | Physical damage (heavy weapons), equip load |
| Endurance | Max stamina, poison/bleed resist |
| Vitality | Max HP, physical defense |
| Intelligence | Sorcery damage, spell slots, magic resist |
| Dexterity | Fast-weapon damage, cast speed, fall control |

Build archetypes: heavy warrior (STR), swift duelist (DEX), battlemage
(INT/STR), curse-bearer (unique scaling with curse level). Level-ups cost
"Echoes" dropped by enemies/bosses; death drops them where you fell (one
recovery attempt — classic souls rule).

## 7. Bosses — 30+ unique major & optional bosses

Each boss: unique design, animations, attack patterns, arena, music, rewards.
Difficulty is high but fair — readable telegraphs, punishable windows.

| # | Boss | Region | Signature |
|---|------|--------|-----------|
| 1 | Ash King, Lord of Cinders | Ash Kingdom | Giant sword, fire slams, phase 2 enrage *(vertical slice boss)* |
| 2 | The Hollow Bell-Ringer | Ash Kingdom | Arena-wide bell shockwaves |
| 3 | Twin Knights of Dusk | Ash Kingdom | Duo fight, mirrored movesets |
| 4 | Carrion Matriarch | Ash Kingdom | Giant crow, aerial dives |
| 5 | Forest Guardian | Shadow Forest | Controls enormous tree roots |
| 6 | The Lantern Witch | Shadow Forest | Teleports between lanterns, hexes |
| 7 | Broodmother of Silk | Shadow Forest | Spider swarm, web traps |
| 8 | Rootbound Colossus | Shadow Forest | Destroyable root armor |
| 9 | Frost Knight | Mountains of Giants | Fast ice-based combos, frostbite |
| 10 | The Ice Matriarch | Mountains of Giants | Blizzard phases, ice pillars |
| 11 | Giant-King Ymirun | Mountains of Giants | Massive slow swings, mountain tremor |
| 12 | Wyvern of the White Peak | Mountains of Giants | Aerial ice breath |
| 13 | Champion of the Arena | City of Blood | Adapts to player's weapon class |
| 14 | The Executioner Twins | City of Blood | Guillotine mechanics |
| 15 | Blood Countess Vellia | City of Blood | Blood magic, life-drain pools |
| 16 | Gargoyle Belltower | City of Blood | Vertical arena, dive attacks |
| 17 | Obsidian Forge-Lord | Kingdom of Fire | Hammer, lava eruptions |
| 18 | The Burning Scholar | Kingdom of Fire | Spell combos, flaming tomes |
| 19 | Magma Leviathan | Kingdom of Fire | Swimming arena, lava waves |
| 20 | Ember Twins | Kingdom of Fire | Fire/ice duality duo |
| 21 | Black Dragon Azrakar | Kingdom of Fire (secret) | Aerial attacks, powerful fire, landing punish windows |
| 22 | Deep-Seer Nhal'koth | Forgotten Underground | Crystal foresight, clones |
| 23 | The Drowned Archivist | Forgotten Underground | Water level changes, ink blights |
| 24 | Leviathan of the Black Lake | Forgotten Underground | Underwater phases |
| 25 | Crystal Colossus | Forgotten Underground | Reflects projectiles, shard rain |
| 26 | Forgotten King | Throne of Darkness | Changes fighting style every 25% HP (sword → spear → magic → fists) |
| 27 | The Clockwork Saint | Throne of Darkness | Time-stop telegraphs |
| 28 | Shadow of the First King | Throne of Darkness | Mirrors player's build |
| 29 | Void Hound Pack | Throne of Darkness | 3-phase pack fight |
| 30 | Herald of the Long Dusk | Throne of Darkness | Reality-fracture arena |
| 31 | **Lord of the Curse** | Throne of Darkness | Multi-phase final boss (3 forms, true final phase if secret conditions met) |
| 32 | Nameless Tomb-Keeper | Ash Kingdom (optional, tutorial) | Hidden early boss, teaches parrying |
| 33 | The Blind Judge | City of Blood (optional) | Sound-based aggro |
| 34 | Starved Apostle | Forgotten Underground (optional) | Curse-buildup gimmick |

## 8. Story & Quests

- **25 main quests** across 5 acts (5 per act): Awakening · Road of Ash ·
  Three Thrones of Ice/Blood/Fire · Descent · The Long Dusk.
- **Optional side quests**: 40+, including NPC questlines with their own
  endings (e.g., the last blacksmith, the witch who remembers you, the knight
  who seeks a worthy death).
- **Hidden storylines**: the player's origin, the First King's pact, the true
  nature of the Flame — uncovered via ancient documents & secret locations.
- **Decisions** that affect NPCs and parts of the world (who rules the Ash
  Kingdom, whether the witch burns, if the dragon lives).

### Four Endings
1. **Save the kingdom** — sever the curse; the world slowly heals.
2. **Continue the curse** — take the Ember Throne as the new jailer.
3. **Control the power of the curse** — become what the first king tried to be.
4. **Secret ending** — collect the 7 Dusk Fragments + the Nameless King's
   memory → break the cycle entirely.

## 9. Exploration

Enter abandoned castles and towers · hidden underground passages · treasure
chests · legendary weapons & armor · mysterious NPCs · secret locations ·
ancient documents (lore collectibles with real plot value) · shortcuts that
interconnect regions (elevators, gates, root-paths, lava tubes).

Legacy dungeons per region are designed like classic souls dungeons: vertical,
looping, shortcut-driven, with one demigod boss at the end.

## 10. Graphics & Audio Direction

**Visuals:** detailed 3D dark-fantasy environments · realistic lighting ·
dynamic weather (fog, rain, snow, ash storms) · day/night cycle · detailed
character armor · high-quality weapon models · smooth combat animations ·
cinematic boss introductions (name banner + camera swoop).

**Audio:** epic orchestral soundtrack · unique theme per major boss ·
environmental soundscapes (wind, distant bells, dripping catacombs) ·
immersive combat SFX with strong impact feel.

## 11. Gameplay Design Rules

- The world feels mysterious, dangerous, and rewarding to explore.
- Not overly linear: freedom to sequence-break, skip to optional bosses,
  find hidden treasures, approach challenges multiple ways.
- Bosses are difficult **but fair**: readable telegraphs, consistent rules,
  opportunities to learn and improve; no unavoidable damage.
- Death is a teacher, not a punishment spiral: run-backs are short or
  shortcut-gated.

## 12. Production Roadmap (how the vision gets built)

| Phase | Deliverable | Status |
|-------|-------------|--------|
| 0 | **Vertical slice** — core combat loop, one arena, Ash King boss, stamina/lock-on/roll, HUD, echoes & leveling (this folder) | ✅ done |
| 1 | Combat v2 — parry/riposte, weapon classes, 3 enemy archetypes, hit feedback polish | next |
| 2 | Region 1 complete — open zone + legacy dungeon + 4 bosses, bonfire network | |
| 3 | Quests & NPCs framework, documents, 2 endings wiring | |
| 4 | Regions 2–3 (Shadow Forest, Mountains of Giants) | |
| 5 | Regions 4–6, weapon arts, infusions | |
| 6 | Throne of Darkness + final boss + all 4 endings | |
| 7 | Audio pass, weather/day-night, cinematic bosses, polish | |

**Engine recommendation for the full game:** Unreal Engine 5 or Unity 6 for a
team production; the web slice proves the combat feel and loop first.
