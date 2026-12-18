# Diablo II Rule Sources Used by the Audit

The audit distinguishes LoD rules from D2R updates where possible. A source supports only the mechanic it explicitly describes; it does not automatically establish every Dragonfall implementation detail.

| Mechanic | Source | Rule extracted |
|---|---|---|
| Chance to hit / character damage | [Blizzard Arreat Summit — Character Information](https://classic.battle.net/diablo2exp/basics/characters.shtml) | Chance to hit uses AR, target defense and relative levels, with class attacker-level bonuses and 5–95% limits; physical weapon damage uses weapon damage and stat/ED modifiers. |
| Resistance penalty and caps | [Blizzard Arreat Summit — Resistances](https://classic.battle.net/diablo2exp/basics/resistances.shtml), [Difficulty Levels](https://classic.battle.net/diablo2exp/basics/difficulty.shtml) | Normal 0, Nightmare -40, Hell -100; minimum -100; default maximum 75, items can raise maximum up to 95. |
| Block chance | [Amazon Basin — Blocking](https://www.theamazonbasin.com/wiki/index.php/Blocking) | LoD block depends on shield block, class block factor, additional block, Dexterity and character level; running changes the effective value. |
| Weapon ED / off-weapon ED | [D2Runewizard — Damage Calculation](https://d2runewizard.com/articles/mechanics/damage-calculation) | Weapon ED is applied to base weapon damage first; flat damage follows; off-weapon ED/stat/skill modifiers apply in a separate stage. |
| Critical Strike / Deadly Strike | [Blizzard Arreat Summit — Magic Item Modifiers](https://classic.battle.net/diablo2exp/items/magic.shtml) | Both can double eligible physical damage; they cannot trigger together to quadruple damage; non-physical spell damage is not generally doubled. |
| Crushing Blow | [Amazon Basin — Crushing Blow](https://www.theamazonbasin.com/wiki/index.php/Crushing_Blow) | Uses a fraction of current life; fraction depends on melee/ranged and target type; multiplayer scaling and physical resistance rules apply. |
| Requirements -% | [Amazon Basin — Requirements](https://www.theamazonbasin.com/wiki/index.php/Requirements) | Reduces Strength/Dexterity requirements of the item carrying the modifier, rounds down, and does not reduce level requirement. |
| FCR / IAS / FHR / FBR breakpoints | [Wowhead — Breakpoints by Class](https://www.wowhead.com/diablo-2/guide/breakpoints-by-class-fcr-ias) | Action speed is frame/breakpoint based and differs by class, action and weapon/animation context. |

## Version caveat

The project is a Dragonfall custom game using Diablo II as its primary reference. These sources are used to identify differences, not to silently replace all custom behavior. Where the source version (LoD vs D2R) or exact action exception is unclear, the rule remains `needs-verification`.


## Item-specific confirmation

- [Blizzard Arreat Summit — Aldur's Watchtower](https://classic.battle.net/diablo2exp/items/sets/sets4.shtml): explicitly states the full-set +350% Enhanced Damage is on the complete set, not on the weapon; it is treated as off-weapon ED. The same reference lists Aldur's Rhythm's +200% Damage to Demons and +50% Damage to Undead; these are creature-type damage modifiers, not weapon ED.
