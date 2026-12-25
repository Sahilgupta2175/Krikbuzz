# Krikbuzz Live: colour palettes

> **Status: Almond & Oxblood is chosen (25 December 2026).** The other four are kept for the record. Nothing in the application code has changed yet. Every value here is used by the clickable preview, [ui-prototype/index.html](ui-prototype/index.html): open **Colours** in it to see all five side by side, and press “Try it everywhere” to walk through the whole design in one of them.

![The Live screen in all five palettes, light on the left and dark on the right](ui-spec-assets/06-palettes.png)

*From top to bottom: Almond & Oxblood, Pearl & Petrol, Cashmere & Bronze, Mauve & Fig, Oat & Ultramarine.*

## 1. The choice: Almond & Oxblood

Oxblood is the one strong colour that already belongs to cricket: it is the ball. Next to almond it reads as leather and paper, not as an alarm: it is dark and slightly blue, where warning reds are bright and orange.

It is the only one of the five that needs no explanation: the page is cricket whites, the accent is the ball. That also means the picture, the logo and the buttons are all the same idea, so the app is recognisable from any screenshot. The dark theme is a deep plum-brown, not black, with a soft coral accent that stays easy on the eyes at night.

One thing to know: its page colour (`#F6EDDF`) is close to the cream of the current app. What changes is everything on it: large tan panels, a strong accent, rounded soft surfaces, and no green at all.

How it compared with the others:

| Palette | How cricket it feels | Comfort over three hours | How fast buttons are found | Watch out for |
|---|---|---|---|---|
| **Almond & Oxblood** | Very strong | High | Very high | Kept apart from error red by depth and by icons |
| **Pearl & Petrol** | Medium | Very high | High | Closest to the green look you wanted to leave |
| **Cashmere & Bronze** | Medium | Very high | Medium | Buttons are the quietest; accent on a panel is 3.7 to 1 |
| **Mauve & Fig** | Strong | High | High | Least connected to cricket |
| **Oat & Ultramarine** | Strong | High | Very high | The bluest; blue is common in apps |

These ratings are my judgement as a designer. The contrast numbers further down are measured.

## 2. What changes in the design

- **The large team-colour blocks are gone.** They were the source of the green. The brand now has one palette of its own, the same in every match.
- **No pure white and no pure black** anywhere as a background, in either theme.
- **Team identity is the name in words.** The ball carries the brand.
- **Wicket, four and six** have their own colours, which are never used for a button.
- The leather ball keeps the same two colours in light and dark, as a real object would.

## 3. The 60-30-10 rule, in practice

| Share | Colour | Where it is used | Where it is not |
|---|---|---|---|
| **60%** | Page, with cards one step lighter | Backgrounds, cards, inputs | Never for a button |
| **30%** | Panel | Score panel, navigation bar, large sections on the landing page, segment controls, “end of over” lines | Not behind long reading text |
| **10%** | Accent | One main button in a view, the open section, the chosen over, the progress of the chase, text links | Never as a large background, never for a wicket |

**Measured on the Live screen at 1440 × 900**, by counting the pixels nearest to each group (page and cards, panels, accent):

| Palette | Light | Dark |
|---|---|---|
| Almond & Oxblood | 66 / 30 / 4 | 68 / 26 / 6 |
| Pearl & Petrol | 66 / 30 / 4 | 68 / 26 / 6 |
| Cashmere & Bronze | 66 / 29 / 5 | 68 / 26 / 6 |
| Mauve & Fig | 64 / 31 / 5 | 68 / 26 / 6 |
| Oat & Ultramarine | 69 / 27 / 4 | 68 / 26 / 6 |

The accent stays below 10% on purpose. On a screen that is read for hours it should mark things, not fill them; the leather ball, which is counted in these numbers, already gives it weight.

## 4. Rules for every palette

| Situation | Rule |
|---|---|
| Main button | `accent` with `onAccent` text. Hover `accentHover`, pressed `accentPress` |
| Second button | 1.5 px `edge` outline. Hover fills with `tint` |
| Disabled | `line` fill, `soft` text, and a reason in words |
| Focus | 3 px `accent` ring, 2 px away |
| Selected | `tint` area plus a second sign: a tick, a bar at the left, or bold text |
| Live | `live` dot and the word “Live”. Reconnecting is a ring, paused is two bars. Never the colour alone |
| Four and six | Pale gold and strong gold with dark numbers. The number says it, the gold repeats it |
| Wicket | A brighter, more orange or more crimson red than the error text, always with a “W” |
| Success, warning, error | As text or icon beside a sentence. Never as a filled area |
| Accent on a panel | For large marks and graphics. Text on a panel is `ink` or `soft` |

**Checked:** 350 pairs, 35 in each of the ten themes, all pass. Body text is at least 7 to 1 on page, card and panel; second text, links and button labels at least 4.5; borders and marks at least 3. Wicket, accent and six also stay apart in simulated red-green colour blindness (deuteranopia), and a letter or number is always there as well. An automated accessibility scan of the Live screen found nothing to correct in any of the ten.

**Not checked:** other kinds of colour blindness, sunlight on a real phone, and printing. No fan has seen these colours yet.

## 5. Almond & Oxblood (chosen)

**The leather of a cricket ball on the cream of cricket whites.** Warm, confident, a little nostalgic. *Page, panel and accent are the values of your reference image, unchanged; the other roles are new.*

- **Why:** Oxblood is the one strong colour that already belongs to cricket: it is the ball. Next to almond it reads as leather and paper, not as an alarm: it is dark and slightly blue, where warning reds are bright and orange.
- **Harmony:** Neighbouring hues: red-violet next to orange-beige. Warm on warm, separated by depth instead of hue.
- **What it says:** Red carries energy, but this deep it reads as leather, wine and club ties: heritage and confidence, without alarm.

| Role | Light | Dark | Use |
|---|---|---|---|
| Page `page` | `#F6EDDF` | `#281D21` | Behind everything. The 60% |
| Card `card` | `#FDF8F0` | `#34272C` | Cards, inputs, sheets. One step lighter than the page |
| Panel `sec` | `#DBC1A9` | `#50353C` | Score panel, navigation bar, large sections. The 30% |
| Panel edge `sec2` | `#CEAF93` | `#61424A` | Lower edge of keys, panel hovered |
| Accent `accent` | `#8D253D` | `#FF9EA8` | Main button, open section, chosen over, progress. The 10% |
| Text on accent `onAccent` | `#FFF6EC` | `#35101A` |  |
| Accent, hovered `accentHover` | `#771C32` | `#FFB7BE` |  |
| Accent, pressed `accentPress` | `#5F1427` | `#F28592` | Also the lower edge of a chosen key |
| Selected `tint` | `#EED5CB` | `#5B3640` | Own row, own message, chosen over, hovered outline button |
| Text `ink` | `#2A181C` | `#F9EEE5` | Primary text, the score |
| Second text `soft` | `#5C413E` | `#D8C2BB` | Notes, times, labels |
| Control border `edge` | `#8C6F62` | `#A38589` | Buttons, inputs, switches |
| Divider `line` | `#E5D4C0` | `#46343A` | Between rows. Decorative |
| Live `live` | `#8D253D` | `#FF9EA8` | The dot beside the word Live |
| Four `four` | `#F3DA96` | `#594910` | Ball mark |
| Text on four `onFour` | `#2A181C` | `#FCEBBE` |  |
| Six `six` | `#E0A32E` | `#F0B73F` | Ball mark |
| Text on six `onSix` | `#2A181C` | `#281D21` |  |
| Wicket `out` | `#D8361A` | `#D93A12` | Ball mark, dot above a bar |
| Text on wicket `onOut` | `#FFFFFF` | `#FFFFFF` |  |
| Success `ok` | `#2C6A47` | `#8FD4A6` | Points won, saved |
| Warning `warn` | `#7F5200` | `#F2C25A` | Offline, slow down |
| Error `err` | `#B4261A` | `#FF8D7E` | Message and field outline |
| Information `info` | `#2F5C86` | `#A3C8EF` | Neutral notices |
| Boundary line `rope` | `#A86A08` | `#F0B73F` | Fours and sixes drawn as thin lines |

| Contrast | Light | Dark |
|---|---|---|
| Text on page | 14.5 | 14.3 |
| Text on panel | 9.8 | 9.6 |
| Second text on panel | 5.4 | 6.4 |
| Button label | 8.0 | 8.6 |
| Link on card | 8.1 | 7.3 |
| Accent mark on panel | 5.0 | 5.6 |
| Border on card | 4.4 | 4.3 |
| Letter on wicket | 4.7 | 4.6 |

## 6. Pearl & Petrol

**Evening light on a wet outfield, taken away from green towards deep water.** Cool, clear, composed. *Page, panel and accent are the values of your reference image, unchanged; the other roles are new.*

- **Why:** Petrol is calm enough for three hours of reading and dark enough to carry white text. The pearl page is only slightly warm, which keeps the blue-green from feeling cold. It is the most neutral of the five and the closest to what the preview had before.
- **Harmony:** One cool family on a page that leans slightly warm. The small temperature difference keeps it from feeling clinical.
- **What it says:** Trust, clarity, composure. The colour of tools and of banks, which is its strength and its limit.

| Role | Light | Dark | Use |
|---|---|---|---|
| Page `page` | `#F4F3EB` | `#162327` | Behind everything. The 60% |
| Card `card` | `#FCFBF6` | `#1F2F34` | Cards, inputs, sheets. One step lighter than the page |
| Panel `sec` | `#C3D3CE` | `#30474B` | Score panel, navigation bar, large sections. The 30% |
| Panel edge `sec2` | `#B1C5BF` | `#3C575C` | Lower edge of keys, panel hovered |
| Accent `accent` | `#00636A` | `#71D8CE` | Main button, open section, chosen over, progress. The 10% |
| Text on accent `onAccent` | `#F3FBF9` | `#06292B` |  |
| Accent, hovered `accentHover` | `#005158` | `#92E4DC` |  |
| Accent, pressed `accentPress` | `#003F45` | `#54C3B9` | Also the lower edge of a chosen key |
| Selected `tint` | `#D8E6E1` | `#24474A` | Own row, own message, chosen over, hovered outline button |
| Text `ink` | `#112326` | `#EFF4EF` | Primary text, the score |
| Second text `soft` | `#3F5557` | `#B7CAC8` | Notes, times, labels |
| Control border `edge` | `#6C8384` | `#7F999B` | Buttons, inputs, switches |
| Divider `line` | `#DEE1D6` | `#2B4045` | Between rows. Decorative |
| Live `live` | `#00636A` | `#71D8CE` | The dot beside the word Live |
| Four `four` | `#F4DE9D` | `#594910` | Ball mark |
| Text on four `onFour` | `#112326` | `#F8E8B4` |  |
| Six `six` | `#E3A72E` | `#F2C04B` | Ball mark |
| Text on six `onSix` | `#112326` | `#162327` |  |
| Wicket `out` | `#C92A1E` | `#DC3340` | Ball mark, dot above a bar |
| Text on wicket `onOut` | `#FFFFFF` | `#FFFFFF` |  |
| Success `ok` | `#1F6B43` | `#8ED7A5` | Points won, saved |
| Warning `warn` | `#7D5300` | `#F0C35C` | Offline, slow down |
| Error `err` | `#B3261E` | `#FF9384` | Message and field outline |
| Information `info` | `#2C5A8C` | `#A5CBF2` | Neutral notices |
| Boundary line `rope` | `#A06808` | `#F2C04B` | Fours and sixes drawn as thin lines |

| Contrast | Light | Dark |
|---|---|---|
| Text on page | 14.6 | 14.5 |
| Text on panel | 10.5 | 8.9 |
| Second text on panel | 5.1 | 5.8 |
| Button label | 6.7 | 9.1 |
| Link on card | 6.8 | 8.2 |
| Accent mark on panel | 4.5 | 5.8 |
| Border on card | 3.9 | 4.6 |
| Letter on wicket | 5.5 | 4.6 |

## 7. Cashmere & Bronze

**A tan leather holdall and an old brass scoreboard frame.** Quiet, crafted, expensive. *Page, panel and accent are the values of your reference image, unchanged; the other roles are new.*

- **Why:** Almost everything is a soft warm grey, so bronze needs very little space to be seen. It is the most restful palette for a long match. Its risk is the other side of that: bronze is quiet, so buttons shout less than in the others.
- **Harmony:** One warm family from page to accent. The calmest kind of harmony there is, and the one with the least contrast of hue.
- **What it says:** Craft, warmth, restraint. It says quality quietly and rarely tires the eye.

| Role | Light | Dark | Use |
|---|---|---|---|
| Page `page` | `#F3EEEA` | `#24201E` | Behind everything. The 60% |
| Card `card` | `#FCF9F6` | `#2F2A27` | Cards, inputs, sheets. One step lighter than the page |
| Panel `sec` | `#CDC3BB` | `#463E39` | Score panel, navigation bar, large sections. The 30% |
| Panel edge `sec2` | `#BFB2A8` | `#554B45` | Lower edge of keys, panel hovered |
| Accent `accent` | `#8A4F2B` | `#E9B37F` | Main button, open section, chosen over, progress. The 10% |
| Text on accent `onAccent` | `#FFF7F0` | `#2E1808` |  |
| Accent, hovered `accentHover` | `#754022` | `#F2C99F` |  |
| Accent, pressed `accentPress` | `#5E3219` | `#DA9C62` | Also the lower edge of a chosen key |
| Selected `tint` | `#E9D8CA` | `#51402F` | Own row, own message, chosen over, hovered outline button |
| Text `ink` | `#271F1A` | `#F5EEE8` | Primary text, the score |
| Second text `soft` | `#51463E` | `#CFC3BA` | Notes, times, labels |
| Control border `edge` | `#84766B` | `#968A80` | Buttons, inputs, switches |
| Divider `line` | `#DED5CD` | `#3F3833` | Between rows. Decorative |
| Live `live` | `#8A4F2B` | `#E9B37F` | The dot beside the word Live |
| Four `four` | `#F2DFA8` | `#594910` | Ball mark |
| Text on four `onFour` | `#271F1A` | `#FAEBB6` |  |
| Six `six` | `#D9A520` | `#FFDB57` | Ball mark |
| Text on six `onSix` | `#271F1A` | `#24201E` |  |
| Wicket `out` | `#D62A1E` | `#D93150` | Ball mark, dot above a bar |
| Text on wicket `onOut` | `#FFFFFF` | `#FFFFFF` |  |
| Success `ok` | `#2C6844` | `#93D3A5` | Points won, saved |
| Warning `warn` | `#755200` | `#F4CB62` | Offline, slow down |
| Error `err` | `#B4261A` | `#FF9384` | Message and field outline |
| Information `info` | `#2F5C86` | `#A9C8EA` | Neutral notices |
| Boundary line `rope` | `#A87308` | `#FFDB57` | Fours and sixes drawn as thin lines |

| Contrast | Light | Dark |
|---|---|---|
| Text on page | 14.1 | 14.1 |
| Text on panel | 9.3 | 9.1 |
| Second text on panel | 5.3 | 6.1 |
| Button label | 6.1 | 9.0 |
| Link on card | 6.2 | 7.6 |
| Accent mark on panel | 3.7 | 5.6 |
| Border on card | 4.2 | 4.2 |
| Letter on wicket | 5.0 | 4.7 |

## 8. Mauve & Fig

**The sky over a floodlit ground ten minutes after sunset.** Modern, unexpected, a little festive. *Page, panel and accent are the values of your reference image, unchanged; the other roles are new.*

- **Why:** Few people expect plum from a cricket app, so it is the most surprising of the five and easy to spot on a crowded home screen. The mauve surfaces are tinted just enough to be felt. In the dark theme it is the richest of them all.
- **Harmony:** One violet family. In the dark theme the page itself is visibly violet, so the brand is present even without the accent.
- **What it says:** Imagination and evening. More fashionable than sporty.

| Role | Light | Dark | Use |
|---|---|---|---|
| Page `page` | `#F8F0F3` | `#261D2C` | Behind everything. The 60% |
| Card `card` | `#FEFAFB` | `#322739` | Cards, inputs, sheets. One step lighter than the page |
| Panel `sec` | `#DBC5D5` | `#4A354F` | Score panel, navigation bar, large sections. The 30% |
| Panel edge `sec2` | `#CDB2C6` | `#5A4260` | Lower edge of keys, panel hovered |
| Accent `accent` | `#713A70` | `#E5A8E1` | Main button, open section, chosen over, progress. The 10% |
| Text on accent `onAccent` | `#FDF4FC` | `#34123A` |  |
| Accent, hovered `accentHover` | `#5E2E5D` | `#EEC2EB` |  |
| Accent, pressed `accentPress` | `#4A2349` | `#D48CCF` | Also the lower edge of a chosen key |
| Selected `tint` | `#ECDBE7` | `#55395A` | Own row, own message, chosen over, hovered outline button |
| Text `ink` | `#251929` | `#F7EFF6` | Primary text, the score |
| Second text `soft` | `#57445B` | `#D2C0D3` | Notes, times, labels |
| Control border `edge` | `#8A7187` | `#98849E` | Buttons, inputs, switches |
| Divider `line` | `#E8D9E1` | `#41324A` | Between rows. Decorative |
| Live `live` | `#713A70` | `#E5A8E1` | The dot beside the word Live |
| Four `four` | `#F5DE9C` | `#594910` | Ball mark |
| Text on four `onFour` | `#251929` | `#FAEAB8` |  |
| Six `six` | `#E3A430` | `#F3C24F` | Ball mark |
| Text on six `onSix` | `#251929` | `#261D2C` |  |
| Wicket `out` | `#CF2620` | `#DD2E20` | Ball mark, dot above a bar |
| Text on wicket `onOut` | `#FFFFFF` | `#FFFFFF` |  |
| Success `ok` | `#2A6B47` | `#93D5A8` | Points won, saved |
| Warning `warn` | `#7C5200` | `#F2C55E` | Offline, slow down |
| Error `err` | `#B3261E` | `#FF938C` | Message and field outline |
| Information `info` | `#3A5996` | `#B0C6F2` | Neutral notices |
| Boundary line `rope` | `#A66C0C` | `#F3C24F` | Fours and sixes drawn as thin lines |

| Contrast | Light | Dark |
|---|---|---|
| Text on page | 15.0 | 14.4 |
| Text on panel | 10.4 | 9.7 |
| Second text on panel | 5.4 | 6.4 |
| Button label | 7.7 | 8.5 |
| Link on card | 8.0 | 7.4 |
| Accent mark on panel | 5.1 | 5.8 |
| Border on card | 4.2 | 4.1 |
| Letter on wicket | 5.3 | 4.7 |

## 9. Oat & Ultramarine

**Fountain-pen ink in a paper scorebook.** Bright, graphic, contemporary. *My own addition.*

- **Why:** My own addition, for contrast. The other four keep page and accent in one family; here a warm page meets a deep, electric blue. Opposite temperatures make the accent jump, so actions are found fastest and less of it is needed.
- **Harmony:** Near opposites: a yellow-leaning page and a violet-blue accent. Opposites raise each other, so the accent needs less area.
- **What it says:** Precision and curiosity. The most energetic and the most digital of the five.

| Role | Light | Dark | Use |
|---|---|---|---|
| Page `page` | `#F1ECE3` | `#1B1B26` | Behind everything. The 60% |
| Card `card` | `#FBF8F2` | `#252533` | Cards, inputs, sheets. One step lighter than the page |
| Panel `sec` | `#D3CABB` | `#38384D` | Score panel, navigation bar, large sections. The 30% |
| Panel edge `sec2` | `#C5B9A7` | `#46465F` | Lower edge of keys, panel hovered |
| Accent `accent` | `#3238A8` | `#AEB4FF` | Main button, open section, chosen over, progress. The 10% |
| Text on accent `onAccent` | `#F6F5FF` | `#15174A` |  |
| Accent, hovered `accentHover` | `#272C8C` | `#C8CCFF` |  |
| Accent, pressed `accentPress` | `#1C2070` | `#959CF3` | Also the lower edge of a chosen key |
| Selected `tint` | `#DEDDEC` | `#35376A` | Own row, own message, chosen over, hovered outline button |
| Text `ink` | `#1D1C2A` | `#F1EFEA` | Primary text, the score |
| Second text `soft` | `#4D4956` | `#C0BDCA` | Notes, times, labels |
| Control border `edge` | `#7E776F` | `#8886A0` | Buttons, inputs, switches |
| Divider `line` | `#DFD7CA` | `#323243` | Between rows. Decorative |
| Live `live` | `#3238A8` | `#AEB4FF` | The dot beside the word Live |
| Four `four` | `#F6E09B` | `#594910` | Ball mark |
| Text on four `onFour` | `#1D1C2A` | `#FAEAB7` |  |
| Six `six` | `#E5A623` | `#F5C350` | Ball mark |
| Text on six `onSix` | `#1D1C2A` | `#1B1B26` |  |
| Wicket `out` | `#B4231F` | `#D92642` | Ball mark, dot above a bar |
| Text on wicket `onOut` | `#FFFFFF` | `#FFFFFF` |  |
| Success `ok` | `#26693F` | `#90D6A6` | Points won, saved |
| Warning `warn` | `#7A5300` | `#F1C55F` | Offline, slow down |
| Error `err` | `#B4261A` | `#FF9385` | Message and field outline |
| Information `info` | `#1F5F94` | `#A6D0F5` | Neutral notices |
| Boundary line `rope` | `#9E6A08` | `#F5C350` | Fours and sixes drawn as thin lines |

| Contrast | Light | Dark |
|---|---|---|
| Text on page | 14.3 | 14.8 |
| Text on panel | 10.3 | 9.9 |
| Second text on panel | 5.4 | 6.2 |
| Button label | 8.6 | 8.6 |
| Link on card | 8.7 | 7.7 |
| Accent mark on panel | 5.7 | 5.9 |
| Border on card | 4.2 | 4.3 |
| Letter on wicket | 6.6 | 4.9 |

## 10. Ready to paste: Almond & Oxblood

For Tailwind v4 in `web/src/styles/index.css`. The other palettes have the same names, so only the values change; all of them are in [palettes.js](ui-prototype/palettes.js).

```css
@theme inline {
  --color-*: initial;
  --color-page: var(--page);
  --color-card: var(--card);
  --color-sec: var(--sec);
  --color-sec2: var(--sec2);
  --color-accent: var(--accent);
  --color-on-accent: var(--on-accent);
  --color-accent-hover: var(--accent-hover);
  --color-accent-press: var(--accent-press);
  --color-tint: var(--tint);
  --color-ink: var(--ink);
  --color-soft: var(--soft);
  --color-edge: var(--edge);
  --color-line: var(--line);
  --color-live: var(--live);
  --color-four: var(--four);
  --color-on-four: var(--on-four);
  --color-six: var(--six);
  --color-on-six: var(--on-six);
  --color-out: var(--out);
  --color-on-out: var(--on-out);
  --color-ok: var(--ok);
  --color-warn: var(--warn);
  --color-err: var(--err);
  --color-info: var(--info);
  --color-rope: var(--rope);
}

:root {
  color-scheme: light;
  --page: #f6eddf;
  --card: #fdf8f0;
  --sec: #dbc1a9;
  --sec2: #ceaf93;
  --accent: #8d253d;
  --on-accent: #fff6ec;
  --accent-hover: #771c32;
  --accent-press: #5f1427;
  --tint: #eed5cb;
  --ink: #2a181c;
  --soft: #5c413e;
  --edge: #8c6f62;
  --line: #e5d4c0;
  --live: #8d253d;
  --four: #f3da96;
  --on-four: #2a181c;
  --six: #e0a32e;
  --on-six: #2a181c;
  --out: #d8361a;
  --on-out: #ffffff;
  --ok: #2c6a47;
  --warn: #7f5200;
  --err: #b4261a;
  --info: #2f5c86;
  --rope: #a86a08;
}

:root[data-theme='dark'] {
  color-scheme: dark;
  --page: #281d21;
  --card: #34272c;
  --sec: #50353c;
  --sec2: #61424a;
  --accent: #ff9ea8;
  --on-accent: #35101a;
  --accent-hover: #ffb7be;
  --accent-press: #f28592;
  --tint: #5b3640;
  --ink: #f9eee5;
  --soft: #d8c2bb;
  --edge: #a38589;
  --line: #46343a;
  --live: #ff9ea8;
  --four: #594910;
  --on-four: #fcebbe;
  --six: #f0b73f;
  --on-six: #281d21;
  --out: #d93a12;
  --on-out: #ffffff;
  --ok: #8fd4a6;
  --warn: #f2c25a;
  --err: #ff8d7e;
  --info: #a3c8ef;
  --rope: #f0b73f;
}
```

## 11. Next step

The [design specification](KRIKBUZZ-UI-UX-DESIGN-SPECIFICATION.md) is written around this palette. Its section 7 holds the rules; this file holds the full record, including the four palettes that were not chosen.
