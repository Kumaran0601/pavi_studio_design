import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import ffmpeg from 'ffmpeg-static';

const output = 'client/public/images/aari_video-optimized.mp4';
const result = spawnSync(ffmpeg, ['-y', '-i', 'client/public/images/aari_video.mp4',
  '-an', '-vf', "scale='min(1280,iw)':-2", '-c:v', 'libx264', '-preset', 'slow',
  '-crf', '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', output], { stdio: 'inherit' });
if (result.status !== 0) throw new Error('Video optimization failed.');
console.log(`Optimized video: ${fs.statSync(output).size} bytes`);
