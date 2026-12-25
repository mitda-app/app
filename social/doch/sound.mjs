// The sound of "Doch.": a real track and a few recorded sounds (audio/CREDITS.md), cut to beats.json. The music plays
// muffled, a party behind a wall, stops with the last kick, and opens up on "doch".
// `sound({ music: false })` leaves the track out, for posting with one from the app's own library.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RATE = 48000;
const B = JSON.parse(readFileSync(new URL('./beats.json', import.meta.url), 'utf8'));
// The track's own seconds: 90 bpm. Its gap is a beat longer than ours, so the part up to the gap and the part from the drop on are cut separately.
const TRACK = { from: 60, knocks: 64, drop: 68 };

const read = (file, filter = 'anull') => {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', fileURLToPath(new URL(`./audio/${file}`, import.meta.url)), '-af', filter, '-ac', '2', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 2 ** 28 });
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
};

export function sound({ music = true } = {}) {
  const n = Math.round(B.length * RATE);
  const mix = new Float64Array(n * 2);
  /** Lays `clip` from its second `skip` on at `t`, for `length` s; past the end it goes on at the start. */
  const lay = (clip, t, gain, { skip = 0, length = 99, fadeIn = 0.003, fadeOut = 0.03, speed = 1 } = {}) => {
    const from = Math.round(t * RATE), count = Math.min(Math.round(length * RATE), Math.floor((clip.length / 2 - skip * RATE) / speed) - 1);
    for (let i = 0; i < count; i++) {
      const env = gain * Math.min(1, i / (fadeIn * RATE), (count - i) / (fadeOut * RATE));
      const p = skip * RATE + i * speed, k = Math.floor(p), q = p - k, at = (((from + i) % n) + n) % n;
      for (let c = 0; c < 2; c++) mix[at * 2 + c] += env * (clip[k * 2 + c] * (1 - q) + (clip[k * 2 + 2 + c] ?? 0) * q);
    }
  };

  if (music) {
    const open = read('track.mp3'), wall = read('track.mp3', 'highpass=f=90,lowpass=f=620,lowpass=f=620'), door = read('track.mp3', 'highpass=f=70,lowpass=f=1500'); // a phone's speaker plays nothing much below 200 Hz
    const [first] = B.stomps, last = B.stomps[2];
    const song = (t) => t - first + TRACK.knocks - TRACK.from; // film seconds → seconds into the clip, up to the gap
    lay(wall, 0, 0.42, { skip: song(0), length: first, fadeIn: 0.02 });
    lay(door, first, 0.55, { skip: song(first), length: last - first + 0.42, fadeOut: 0.12 }); // each kick opens the door a little
    lay(open, B.drop, 1.0, { skip: TRACK.drop - TRACK.from, length: B.leave - B.drop + 0.1, fadeOut: 0.12 });
    lay(wall, B.leave, 0.42, { skip: TRACK.drop - TRACK.from + B.leave - B.drop, length: B.length - B.leave, fadeIn: 0.1, fadeOut: 0.02 });
  }

  const thud = read('fall.flac', 'lowpass=f=2600'), drum = read('drum.wav'), rush = read('whoosh.flac', 'highpass=f=160'), swish = read('swish.flac', 'highpass=f=160');
  const k = music ? 1 : 1.6;
  lay(thud, B.land, 0.3 * k, { length: 0.5 });
  lay(swish, B.stare - 0.2, 0.2 * k, { speed: 1.2 }); // the camera jumps at him
  lay(swish, B.leap - 0.02, 0.2 * k);
  B.stomps.forEach((t, i) => { lay(thud, t, 0.75 * k, { length: 0.7, speed: 1 + i * 0.06 }); lay(drum, t, 0.5 * k, { length: 0.8, fadeOut: 0.4 }); lay(swish, t + 0.06, 0.16 * k, { speed: 1 + i * 0.1 }); });
  lay(thud, B.hole, 0.22 * k, { length: 0.4, speed: 1.25 });
  lay(rush, B.up - 0.04, 0.32 * k);
  lay(rush, B.drop - 0.42, 0.4 * k, { length: 0.45, speed: 1.15 });
  lay(thud, B.drop, 0.9 * k, { length: 1 }); lay(drum, B.drop, 0.9 * k, { length: 1.6, fadeOut: 0.9 });
  lay(thud, B.end, 0.35 * k, { length: 0.5, speed: 1.15 });
  lay(rush, B.pan - 0.05, 0.42 * k); lay(thud, B.dot, 0.45 * k, { length: 0.6, speed: 1.1 });
  lay(rush, B.leave - 0.02, 0.36 * k);

  let peak = 0;
  for (let i = 0; i < mix.length; i++) peak = Math.max(peak, Math.abs((mix[i] = Math.tanh(mix[i]))));
  const wav = Buffer.alloc(44 + n * 4);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < mix.length; i++) wav.writeInt16LE(Math.round((mix[i] / peak) * 0.89 * 32767), 44 + i * 2);
  return wav;
}
