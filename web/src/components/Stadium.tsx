// The programme's cover art: a flat ground at sunset, where the setting sun is a stitched ball. Each side's city has
// its own landmark behind the stands. Pure decoration, so it is hidden from assistive technology.
import type { ReactNode } from 'react';

const INK = '#123e34';
const CREAM = '#fbf6e9';

// Every landmark stands on y = 0 and is centred on x = 0, so the cover and the small prints can both use it
const LANDMARKS: Record<string, { palms: boolean; art: ReactNode }> = {
  // The Gateway of India
  Mumbai: {
    palms: true,
    art: (
      <>
        <path fillRule="evenodd" d="M-60 0V-58H-27V-74H27V-58H60V0ZM-15 0H15V-38Q14 -54 0 -61Q-14 -54 -15 -38ZM-50 0H-34V-24Q-35 -35 -42 -39Q-49 -35 -50 -24ZM34 0H50V-24Q49 -35 42 -39Q35 -35 34 -24Z" />
        <path d="M-64 -62H-54V-58H-64ZM54 -62H64V-58H54ZM-31 -79H31V-74H-31Z" />
        {[-27, 27].map((x) => (
          <path key={x} d={`M${x - 5} -74V-92H${x + 5}V-74ZM${x - 7} -92Q${x - 6} -101 ${x} -104Q${x + 6} -101 ${x + 7} -92Z`} />
        ))}
        {[-58, 58].map((x) => (
          <path key={x} d={`M${x - 4} -58V-68H${x + 4}V-58ZM${x - 5} -68Q${x - 4} -74 ${x} -77Q${x + 4} -74 ${x + 5} -68Z`} />
        ))}
        <path d="M-24 -67H24M-56 -51H-29M29 -51H56" stroke={CREAM} strokeWidth="2.4" strokeDasharray="4 3" />
      </>
    ),
  },
  // India Gate
  Delhi: {
    palms: false,
    art: (
      <>
        <path fillRule="evenodd" d="M-38 0V-86H38V0ZM-16 0H16V-50A16 16 0 0 0 -16 -50Z" />
        <path d="M-43 -92H43V-86H-43ZM-34 -103H34V-92H-34ZM-22 -110H22V-103H-22ZM-14 -110Q0 -120 14 -110Z" />
        <path d="M-58 0V-32H-38V0ZM38 0V-32H58V0ZM-61 -37H-38V-32H-61ZM38 -37H61V-32H38Z" />
        <path d="M-33 -76H33" stroke={CREAM} strokeWidth="2.6" strokeDasharray="6 3" />
        <path d="M-32 -60V-12M32 -60V-12M-48 -26V0M48 -26V0" stroke={CREAM} strokeWidth="1.8" opacity=".7" />
      </>
    ),
  },
  // A temple gopuram
  Chennai: {
    palms: true,
    art: (
      <>
        <path fillRule="evenodd" d="M-48 0V-22H-43V-37H-38V-51H-33V-64H-29V-76H-25V-87H-21V-97H21V-87H25V-76H29V-64H33V-51H38V-37H43V-22H48V0ZM-8 0H8V-16H-8Z" />
        <path d="M-24 -97Q-22 -112 0 -113Q22 -112 24 -97Z" />
        {[-16, -8, 0, 8, 16].map((x) => (
          <path key={x} d={`M${x - 1} -110H${x + 1}L${x} -122Z`} />
        ))}
        <g stroke={CREAM} strokeWidth="4.4" strokeDasharray="4 3.4">
          <path d="M-37 -29H38M-32 -44H33M-28 -57H29M-24 -70H25M-20 -81H21" />
        </g>
        <path d="M-15 -103H15" stroke={CREAM} strokeWidth="2.4" strokeDasharray="3 3" />
      </>
    ),
  },
  // Howrah Bridge
  Kolkata: {
    palms: true,
    art: (
      <g fill="none" stroke={INK}>
        <path strokeWidth="4" d="M-150 -30H150" />
        <path strokeWidth="3.4" d="M-150 -40Q-106 -56 -72 -94Q-40 -54 0 -52Q40 -54 72 -94Q106 -56 150 -40" />
        <path strokeWidth="5" d="M-79 0L-73 -96M-65 0L-71 -96M79 0L73 -96M65 0L71 -96" />
        <path strokeWidth="1.7" d="M-134 -30V-45L-116 -30V-53L-98 -30V-65L-82 -30M-62 -30V-82L-46 -30V-67L-30 -30V-57L-14 -30V-53L0 -30L14 -53V-30L30 -57V-30L46 -67V-30L62 -82V-30M82 -30L98 -65V-30L116 -53V-30L134 -45V-30" />
        <path strokeWidth="2" d="M-77 -14H-67M-76 -48H-69M77 -14H67M76 -48H69" />
      </g>
    ),
  },
  // Vidhana Soudha
  Bengaluru: {
    palms: false,
    art: (
      <>
        <path d="M-108 0V-36H108V0ZM-112 -41H112V-36H-112ZM-36 0V-54H36V0ZM-41 -60H41V-54H-41ZM-18 -60V-69H18V-60Z" />
        <path d="M-20 -69Q-23 -90 0 -96Q23 -90 20 -69ZM-1.3 -96H1.3V-108H-1.3Z" />
        {[-92, -56, 56, 92].map((x) => (
          <path key={x} d={`M${x - 9} -41V-46H${x + 9}V-41ZM${x - 9} -46Q${x - 9} -57 ${x} -59Q${x + 9} -57 ${x + 9} -46Z`} />
        ))}
        <path d="M-102 -27H-42M42 -27H102M-102 -12H-42M42 -12H102" stroke={CREAM} strokeWidth="5.4" strokeDasharray="5 4" />
        <path d="M-27 -48V-3M-16 -48V-3M-5 -48V-3M5 -48V-3M16 -48V-3M27 -48V-3" stroke={CREAM} strokeWidth="3.4" opacity=".9" />
      </>
    ),
  },
  // The Charminar
  Hyderabad: {
    palms: false,
    art: (
      <>
        <path fillRule="evenodd" d="M-38 0V-70H38V0ZM-19 0H19V-28Q17 -45 0 -55Q-17 -45 -19 -28Z" />
        <path d="M-26 -70V-80H26V-70ZM-12 -80Q-12 -90 0 -94Q12 -90 12 -80Z" />
        {[-42, 42].map((x) => (
          <path key={x} d={`M${x - 6} 0V-108H${x + 6}V0ZM${x - 9} -60H${x + 9}V-55H${x - 9}ZM${x - 9} -84H${x + 9}V-79H${x - 9}ZM${x - 8} -108H${x + 8}V-104H${x - 8}ZM${x - 6} -108Q${x - 7} -118 ${x} -124Q${x + 7} -118 ${x + 6} -108Z`} />
        ))}
        <path d="M-31 -62H31" stroke={CREAM} strokeWidth="5" strokeDasharray="5 3.6" />
        <path d="M-21 -75H21" stroke={CREAM} strokeWidth="2.4" strokeDasharray="3 3" />
      </>
    ),
  },
};

// A clock pavilion, for a side whose city is not drawn yet
const PAVILION = {
  palms: true,
  art: (
    <>
      <path fill={CREAM} d="M-46 0V-44H47V0ZM-11 -54V-78H12V-54Z" />
      <path d="M-58 -40 -26 -61H27L58 -40ZM-16 -77 0 -91 17 -77Z" />
      <path stroke={INK} strokeWidth="2" d="M0 -87V-109" />
      <path d="M1 -109 19 -105 1 -100Z" />
      <circle cx=".5" cy="-67" r="6.3" />
      <path d="M.5 -71.5V-67L4 -65" fill="none" stroke={CREAM} strokeWidth="1.3" />
      <path d="M-41 -30H44M-41 -10H44" stroke={INK} strokeWidth="13" strokeDasharray="8 4" />
    </>
  ),
};

const landmarkOf = (team: string) => LANDMARKS[team.split(' ')[0] ?? ''] ?? PAVILION;

/** A small print of the city, for a row in the fixture list */
export function Skyline({ team, className = '' }: { team: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="-116 -128 232 132" preserveAspectRatio="xMidYMax meet" className={className}>
      <g fill={INK}>{landmarkOf(team).art}</g>
      <path d="M-116 1.5H116" stroke={INK} strokeWidth="3" />
    </svg>
  );
}

function Palm() {
  return (
    <g fill={INK}>
      <path d="M-3 144Q16 62 0 0Q21 54 6 144Z" />
      <use href="#leaf" transform="rotate(-60) scale(.94)" />
      <use href="#leaf" transform="rotate(-14)" />
      <use href="#leaf" transform="rotate(23) scale(1.05)" />
      <use href="#leaf" transform="rotate(59) scale(.72)" />
      <use href="#leaf" transform="scale(-1 1) rotate(15) scale(1.1)" />
      <use href="#leaf" transform="scale(-1 1) rotate(48) scale(.85)" />
      <use href="#leaf" transform="scale(-1 1) rotate(-30) scale(.9)" />
    </g>
  );
}

function Shade() {
  return (
    <g fill={INK}>
      <path d="M-4 144Q2 96 -2 60H8Q5 96 10 144Z" />
      <path d="M-40 66Q-52 44 -32 34Q-34 12 -10 14Q2 -4 20 10Q44 8 42 32Q60 42 46 62Q30 76 4 68Q-24 78 -40 66Z" />
      <path d="M-24 46Q-14 32 2 38M6 26Q20 20 28 32" fill="none" stroke={CREAM} strokeWidth="2" opacity=".55" />
    </g>
  );
}

function Floodlight() {
  return (
    <>
      <path d="M0 12L-4 105H5L2 12Z" fill={INK} />
      <path d="M-30 -12H30V16H-30Z" fill={INK} />
      <path d="M-26 -7H28M-26 0H28M-26 7H28" fill="none" stroke="#f9ebcb" strokeDasharray="4 3" strokeWidth="4.2" />
    </>
  );
}

/** One per page: the pattern and clip ids are global to the document */
export function Stadium({ team, className = '' }: { team: string; className?: string }) {
  const { palms, art } = landmarkOf(team);
  const Tree = palms ? Palm : Shade;
  return (
    <svg aria-hidden="true" viewBox="0 0 510 300" preserveAspectRatio="xMaxYMax meet" className={className}>
      <defs>
        <pattern id="dots" patternUnits="userSpaceOnUse" width="4.5" height="4.5" patternTransform="rotate(25)">
          <circle cx="2.25" cy="2.25" r="1.05" fill="#f9ebcb" />
        </pattern>
        <path id="leaf" d="M0 0Q29 -22 57 2L48 -1 52 2 32 -2 36 1 20 -2 23 .6Q13 -2 0 0Z" />
        <clipPath id="sun">
          <circle cx="294" cy="159" r="120" />
        </clipPath>
      </defs>
      <circle cx="294" cy="159" r="120" fill="#ff613b" />
      <g clipPath="url(#sun)" fill="none" stroke="#ffecc9">
        <path d="M210 42Q422 96 363 282M218 38Q430 92 371 282" strokeWidth="2.3" />
        <path d="M198 46Q414 99 355 282M228 34Q438 91 379 282" strokeWidth="3.2" strokeDasharray="3 5" />
      </g>
      <path d="M176 164H413V254H176Z" fill="url(#dots)" clipPath="url(#sun)" opacity=".56" />
      <g stroke={INK} fill="none" strokeLinecap="round" strokeWidth="2.2">
        <path d="M82 89q8 -1 14 5q2 -7 10 -10M122 64q12 -2 19 5q4 -10 16 -13M146 99q6 0 10 4q3 -6 9 -7" />
      </g>
      <g transform="translate(150 146) rotate(-13) scale(.74)">
        <Floodlight />
      </g>
      <g transform="translate(456 134) rotate(11) scale(.8)">
        <Floodlight />
      </g>
      <g fill={INK} transform="translate(300 222) scale(1.12)">
        {art}
      </g>
      <path fill="#8dad90" d="M31 260Q208 164 510 209V300H15Z" />
      <path fill="#d8e4bb" d="M23 274Q165 212 510 227V300H9Z" />
      <path fill={CREAM} d="M33 249 126 211 133 216 196 203 204 213 275 205 300 214 356 206 372 214 413 212 466 204 510 226V247Q159 217 33 260Z" />
      <path fill={INK} d="M62 248 120 218 127 225 188 211 196 220 262 211 282 221 328 212 352 220 403 218 465 210 510 231V245Q282 217 62 251Z" />
      <path d="M50 261Q241 203 510 237V252Q222 220 50 267Z" fill="#335c46" />
      <path d="M93 252Q238 213 510 240V250Q230 225 93 258Z" fill="url(#dots)" />
      <path d="M0 300Q115 218 510 252V300Z" fill="#91ba84" />
      <path d="M3 300Q110 220 510 251" fill="none" stroke="#faf4e5" strokeWidth="4" />
      <path d="M59 300 205 246 247 243 169 300M253 300 291 243 334 243 359 300M439 300 377 244 425 246 510 287V300Z" fill="#659969" />
      <path d="M87 300Q153 258 510 269" stroke="#fcf3d6" strokeWidth="2.6" fill="none" />
      <g transform="translate(69 181) rotate(-8) scale(.69)">
        <Tree />
      </g>
      <g transform="translate(120 166) rotate(8) scale(.8)">
        <Tree />
      </g>
      <g transform="translate(478 178) rotate(-5) scale(.77)">
        <Tree />
      </g>
      <path d="M0 300Q34 280 96 274L56 290Q119 273 178 282L119 296Q181 287 243 300M510 300H330Q420 281 510 290Z" fill="#103f36" />
    </svg>
  );
}
