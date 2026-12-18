import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const films = [
  [
    '70s',
    70,
    [
      2.4, 6.6, 10, 13.7, 16.8, 19.8, 22.7, 24.52, 25.52, 26.52, 29.6, 31.5, 34, 37.4, 40.8, 45.5, 49.1,
      53.3, 59, 68.4,
    ],
  ],
  ['Web-70s', 70, []],
  ['30s', 30, [1, 3.9, 6, 7.4, 9, 10.6, 14.4, 15.7, 18.3, 21.8, 25.4, 29]],
  ['Reels-30s', 30, [1, 4.3, 6, 7.5, 9, 10.6, 14.4, 15.7, 18.3, 21.7, 25.4, 29]],
  ['15s', 15, [0.8, 2.5, 3.5, 4.2, 5, 5.65, 6.8, 7.5, 9.1, 10.3, 11.9, 14.3]],
  ['Logo', 5, [0.16, 0.45, 1.35, 4.6]],
];
const run = (cmd, ...args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 16 * 1024 ** 2 });
mkdirSync('out/qa', { recursive: true });
const selected = process.argv.slice(2);
const checks = [];
for (const [id, seconds, samples] of films) {
  if (selected.length && !selected.includes(id)) continue;
  const f = 'out/Cuadrevo-' + id + '.mp4',
    v = id === 'Reels-30s',
    silent = id === 'Web-70s';
  const { streams, format } = JSON.parse(
    run('ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', f),
  );
  const video = streams.find((s) => s.codec_type === 'video'),
    audio = streams.find((s) => s.codec_type === 'audio');
  assert.equal(video.codec_name, 'h264');
  assert.equal(video.width, v ? 1080 : 1920);
  assert.equal(video.height, v ? 1920 : 1080);
  assert.equal(video.avg_frame_rate, '30/1');
  assert.equal(+video.nb_frames, seconds * 30);
  assert.ok(Math.abs(+format.duration - seconds) < 0.04);
  assert.equal(streams.length, silent ? 1 : 2);
  assert.equal(audio?.codec_name, silent ? undefined : 'aac');
  if (audio) {
    assert.equal(+audio.sample_rate, 48000);
    assert.equal(audio.channels, 2);
    assert.ok(Math.abs(+audio.duration - seconds) < 0.04);
  }
  run('ffmpeg', '-v', 'error', '-xerror', '-i', f, '-f', 'null', '-');
  if (samples.length) {
    const filter = samples.map((t) => 'eq(n\\,' + Math.round(t * 30) + ')').join('+');
    run(
      'ffmpeg',
      '-v',
      'error',
      '-y',
      '-i',
      f,
      '-vf',
      'select=' + filter + ',scale=' + (v ? 254 : 360) + ':-2,tile=4x' + Math.ceil(samples.length / 4),
      '-frames:v',
      '1',
      '-q:v',
      '2',
      'out/qa/' + id + '.jpg',
    );
  }
  const record = {
    file: f,
    seconds,
    codec: video.codec_name,
    width: video.width,
    height: video.height,
    frames: Number(video.nb_frames),
    fps: 30,
    audio: audio?.codec_name || null,
  };
  checks.push(record);
  console.log(record);
}
assert.ok(checks.length);
if (!selected.length) {
  run(
    'ffmpeg',
    '-v',
    'error',
    '-ss',
    '59',
    '-i',
    'out/Cuadrevo-70s.mp4',
    '-frames:v',
    '1',
    '-q:v',
    '1',
    '-y',
    'out/Cuadrevo-Preview.jpg',
  );
  writeFileSync('out/qa/verificacion.json', JSON.stringify(checks, null, 2));
}
