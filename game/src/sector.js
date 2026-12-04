// Sector layout: fourteen invented survey sites, two refuelling stations,
// three asteroid belts and three nebulae, hand-placed across the sector.
// Nothing here copies a commercial game: names, colours and findings are original.
import { STAR } from './config.js';

export const SURVEY_SITES = [
  { id: 'aurelia', name: 'Aurelia Prime', kind: 'Verdant planet', x: 900, y: 600, radius: 52, color: '#3ec98f', color2: '#1d6f52', data: 40, salvage: 8, finding: 'Rainforest continents breathe in slow green tides; river deltas glow with pollen-light.', hint: 'A cold moon keeps watch sunward — seek Kestrel Moon.' },
  { id: 'kestrel', name: 'Kestrel Moon', kind: 'Cratered moon', x: 1500, y: 1400, radius: 30, color: '#c8ccd4', color2: '#7d8590', data: 32, salvage: 12, finding: 'Crater floors hold mirror-flat ice and the footprints of no one. Something sang here, once.', hint: 'A ringed giant turns below — seek Varn, the Amber Giant.' },
  { id: 'varn', name: 'Varn', kind: 'Gas giant', x: 2400, y: 700, radius: 78, color: '#e8a94e', color2: '#a35d1f', data: 45, salvage: 6, finding: 'Storm bands roll like slow amber rivers. Skim the rings to scoop fuel from the giant\u2019s breath.', hint: 'A broken hull drifts east — seek the wreck of the SS Meridian.' },
  { id: 'meridian', name: 'SS Meridian', kind: 'Derelict wreck', x: 3200, y: 1100, radius: 26, color: '#b08968', color2: '#6f4e37', data: 38, salvage: 26, finding: 'Her log ends mid-sentence: \u201cThe choir is not a sound.\u201d Her cargo pods are intact.', hint: 'Something violet hums beyond the wreck — seek the Choir Anomaly.' },
  { id: 'choir', name: 'Choir Anomaly', kind: 'Signal anomaly', x: 4100, y: 800, radius: 36, color: '#b388ff', color2: '#5e35b1', data: 55, salvage: 5, finding: 'Seven tones repeat in prime-number steps. The signal answers your scan with a polite delay.', hint: 'Desert winds bury a red world ahead — seek Rustfall.' },
  { id: 'rustfall', name: 'Rustfall', kind: 'Desert planet', x: 4800, y: 1400, radius: 58, color: '#e07a5f', color2: '#8d3b2a', data: 42, salvage: 10, finding: 'Dune seas hide buried riverbeds and rust-red spires carved by wind into arches.', hint: 'Ice waits at the sector\u2019s far rim — seek Icemere.' },
  { id: 'icemere', name: 'Icemere', kind: 'Ice planet', x: 5000, y: 2400, radius: 48, color: '#a8dadc', color2: '#457b9d', data: 40, salvage: 9, finding: 'Frozen seas crack in blue geometry. Warm vents bloom with glass flowers under the ice.', hint: 'A lone beacon blinks to the south-west — seek the Hollow Beacon.' },
  { id: 'beacon', name: 'Hollow Beacon', kind: 'Silent beacon', x: 4300, y: 2900, radius: 28, color: '#4cc9f0', color2: '#1d6fa5', data: 36, salvage: 14, finding: 'The beacon repeats one word in a dead survey code: \u201cwelcome\u201d. Its lamp still burns.', hint: 'Deep water calls below — seek Brine Deep.' },
  { id: 'brine', name: 'Brine Deep', kind: 'Ocean planet', x: 3400, y: 3100, radius: 54, color: '#2a6f97', color2: '#123a5c', data: 44, salvage: 7, finding: 'One endless ocean, salt-dark and patient. Whale-sized shadows pass far below the waves.', hint: 'Fire sleeps in the west — seek the Ember Cradle.' },
  { id: 'ember', name: 'Ember Cradle', kind: 'Volcanic moon', x: 2400, y: 2900, radius: 44, color: '#ff6b35', color2: '#7a1f0d', data: 46, salvage: 11, finding: 'Lava lakes pulse like a slow heartbeat. New islands are born while you watch.', hint: 'A garden grows in the quiet west — seek the Quiet Garden.' },
  { id: 'garden', name: 'Quiet Garden', kind: 'Garden world', x: 1500, y: 2800, radius: 40, color: '#90be6d', color2: '#3a6b35', data: 38, salvage: 6, finding: 'Meadows of silver grass sway with no wind. Seed-pods drift up and fall like slow snow.', hint: 'Old stone waits north — seek the Pale Archive.' },
  { id: 'archive', name: 'Pale Archive', kind: 'Ruined archive', x: 700, y: 2100, radius: 34, color: '#e9e4d8', color2: '#8a8578', data: 52, salvage: 18, finding: 'Stone tablets hold star charts older than any known survey — including charts of this sector.', hint: 'Twin lights burn in the south — seek the Twin Lanterns.' },
  { id: 'lanterns', name: 'Twin Lanterns', kind: 'Binary anomaly', x: 900, y: 3300, radius: 30, color: '#ffd166', color2: '#c77d1e', data: 48, salvage: 8, finding: 'Two lights orbit each other, trading places every few minutes, never touching, never apart.', hint: 'One last mystery hums at the sector\u2019s heart-south — seek the Veil Heart.' },
  { id: 'veilheart', name: 'Veil Heart', kind: 'Veil anomaly', x: 2800, y: 3350, radius: 36, color: '#f15bb5', color2: '#6a1b6e', data: 60, salvage: 15, finding: 'The Veil folds here like cloth. Through the fold: stars you have not charted yet. The survey is complete.', hint: 'All fourteen sites charted. The Veil keeps its last secret for the next survey.' },
];

export const STATIONS = [
  { id: 'lumen', name: 'Port Lumen', x: 650, y: 950, radius: 30 },
  { id: 'haven', name: 'Haven Relay', x: 4950, y: 2950, radius: 30 },
];

export const BELTS = [
  { x: 2000, y: 1900, radius: 560, thickness: 150, rocks: 64 },
  { x: 3800, y: 2000, radius: 480, thickness: 140, rocks: 56 },
  { x: 2900, y: 950, radius: 390, thickness: 130, rocks: 48 },
];

export const NEBULAE = [
  { x: 1200, y: 2400, rx: 620, ry: 420, color: '138, 92, 200' },
  { x: 4300, y: 1700, rx: 560, ry: 380, color: '46, 160, 170' },
  { x: 2800, y: 800, rx: 520, ry: 340, color: '200, 90, 130' },
];

export function buildSector(rand) {
  const stars = [];
  for (let layer = 0; layer < 2; layer += 1) {
    const layerStars = [];
    const count = layer === 0 ? 420 : 260;
    for (let i = 0; i < count; i += 1) {
      layerStars.push({
        x: rand() * 5600,
        y: rand() * 3800,
        r: layer === 0 ? 0.6 + rand() * 1.1 : 1.2 + rand() * 1.6,
        tw: rand() * Math.PI * 2,
      });
    }
    stars.push(layerStars);
  }
  const rocks = [];
  for (const belt of BELTS) {
    for (let i = 0; i < belt.rocks; i += 1) {
      const ang = rand() * Math.PI * 2;
      const dist = belt.radius + (rand() - 0.5) * belt.thickness;
      rocks.push({
        x: belt.x + Math.cos(ang) * dist,
        y: belt.y + Math.sin(ang) * dist,
        r: 6 + rand() * 9,
        rot: rand() * Math.PI * 2,
        spin: (rand() - 0.5) * 0.4,
      });
    }
  }
  return { stars, rocks, star: STAR };
}
