// The five palettes, complete. The preview, the colour page and docs/KRIKBUZZ-COLOR-PALETTES.md are all made from this table.
// page 60%, sec 30%, accent 10%. The first three of every palette 01 to 04 are the values from the reference image, unchanged.
const ROLES = ['page', 'card', 'sec', 'sec2', 'accent', 'onAccent', 'accentHover', 'accentPress', 'tint', 'ink', 'soft', 'edge', 'line', 'live', 'four', 'onFour', 'six', 'onSix', 'out', 'onOut', 'ok', 'warn', 'err', 'info', 'rope'];
const roleset = (s) => Object.fromEntries(s.trim().split(/\s+/).map((v, i) => [ROLES[i], '#' + v]));
const PALETTES = [
  { id: 'oxblood', name: 'Almond & Oxblood', by: 'reference', mood: 'Warm, confident, a little nostalgic',
    idea: 'The leather of a cricket ball on the cream of cricket whites.',
    why: 'Oxblood is the one strong colour that already belongs to cricket: it is the ball. Next to almond it reads as leather and paper, not as an alarm: it is dark and slightly blue, where warning reds are bright and orange.',
    light: roleset('F6EDDF FDF8F0 DBC1A9 CEAF93 8D253D FFF6EC 771C32 5F1427 EED5CB 2A181C 5C413E 8C6F62 E5D4C0 8D253D F3DA96 2A181C E0A32E 2A181C D8361A FFFFFF 2C6A47 7F5200 B4261A 2F5C86 A86A08'),
    dark: roleset('281D21 34272C 50353C 61424A FF9EA8 35101A FFB7BE F28592 5B3640 F9EEE5 D8C2BB A38589 46343A FF9EA8 594910 FCEBBE F0B73F 281D21 D93A12 FFFFFF 8FD4A6 F2C25A FF8D7E A3C8EF F0B73F') },
  { id: 'petrol', name: 'Pearl & Petrol', by: 'reference', mood: 'Cool, clear, composed',
    idea: 'Evening light on a wet outfield, taken away from green towards deep water.',
    why: 'Petrol is calm enough for three hours of reading and dark enough to carry white text. The pearl page is only slightly warm, which keeps the blue-green from feeling cold. It is the most neutral of the five and the closest to what the preview had before.',
    light: roleset('F4F3EB FCFBF6 C3D3CE B1C5BF 00636A F3FBF9 005158 003F45 D8E6E1 112326 3F5557 6C8384 DEE1D6 00636A F4DE9D 112326 E3A72E 112326 C92A1E FFFFFF 1F6B43 7D5300 B3261E 2C5A8C A06808'),
    dark: roleset('162327 1F2F34 30474B 3C575C 71D8CE 06292B 92E4DC 54C3B9 24474A EFF4EF B7CAC8 7F999B 2B4045 71D8CE 594910 F8E8B4 F2C04B 162327 DC3340 FFFFFF 8ED7A5 F0C35C FF9384 A5CBF2 F2C04B') },
  { id: 'bronze', name: 'Cashmere & Bronze', by: 'reference', mood: 'Quiet, crafted, expensive',
    idea: 'A tan leather holdall and an old brass scoreboard frame.',
    why: 'Almost everything is a soft warm grey, so bronze needs very little space to be seen. It is the most restful palette for a long match. Its risk is the other side of that: bronze is quiet, so buttons shout less than in the others.',
    light: roleset('F3EEEA FCF9F6 CDC3BB BFB2A8 8A4F2B FFF7F0 754022 5E3219 E9D8CA 271F1A 51463E 84766B DED5CD 8A4F2B F2DFA8 271F1A D9A520 271F1A D62A1E FFFFFF 2C6844 755200 B4261A 2F5C86 A87308'),
    dark: roleset('24201E 2F2A27 463E39 554B45 E9B37F 2E1808 F2C99F DA9C62 51402F F5EEE8 CFC3BA 968A80 3F3833 E9B37F 594910 FAEBB6 FFDB57 24201E D93150 FFFFFF 93D3A5 F4CB62 FF9384 A9C8EA FFDB57') },
  { id: 'fig', name: 'Mauve & Fig', by: 'reference', mood: 'Modern, unexpected, a little festive',
    idea: 'The sky over a floodlit ground ten minutes after sunset.',
    why: 'Few people expect plum from a cricket app, so it is the most surprising of the five and easy to spot on a crowded home screen. The mauve surfaces are tinted just enough to be felt. In the dark theme it is the richest of them all.',
    light: roleset('F8F0F3 FEFAFB DBC5D5 CDB2C6 713A70 FDF4FC 5E2E5D 4A2349 ECDBE7 251929 57445B 8A7187 E8D9E1 713A70 F5DE9C 251929 E3A430 251929 CF2620 FFFFFF 2A6B47 7C5200 B3261E 3A5996 A66C0C'),
    dark: roleset('261D2C 322739 4A354F 5A4260 E5A8E1 34123A EEC2EB D48CCF 55395A F7EFF6 D2C0D3 98849E 41324A E5A8E1 594910 FAEAB8 F3C24F 261D2C DD2E20 FFFFFF 93D5A8 F2C55E FF938C B0C6F2 F3C24F') },
  { id: 'ultramarine', name: 'Oat & Ultramarine', by: 'mine', mood: 'Bright, graphic, contemporary',
    idea: 'Fountain-pen ink in a paper scorebook.',
    why: 'My own addition, for contrast. The other four keep page and accent in one family; here a warm page meets a deep, electric blue. Opposite temperatures make the accent jump, so actions are found fastest and less of it is needed.',
    light: roleset('F1ECE3 FBF8F2 D3CABB C5B9A7 3238A8 F6F5FF 272C8C 1C2070 DEDDEC 1D1C2A 4D4956 7E776F DFD7CA 3238A8 F6E09B 1D1C2A E5A623 1D1C2A B4231F FFFFFF 26693F 7A5300 B4261A 1F5F94 9E6A08'),
    dark: roleset('1B1B26 252533 38384D 46465F AEB4FF 15174A C8CCFF 959CF3 35376A F1EFEA C0BDCA 8886A0 323243 AEB4FF 594910 FAEAB7 F5C350 1B1B26 D92642 FFFFFF 90D6A6 F1C55F FF9385 A6D0F5 F5C350') },
];
const CSSVAR = { sec: 'sec', sec2: 'sec2', onAccent: 'on-accent', accentHover: 'accent-hover', accentPress: 'accent-press', onFour: 'on-four', onSix: 'on-six', onOut: 'on-out' };
if (typeof module !== 'undefined') module.exports = { PALETTES, ROLES, CSSVAR };
