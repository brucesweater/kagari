// pictures of several places with a free camera: node tools/shot.mjs X --query "silent=1&free=1&at=0,140,260&yaw=3.14&pitch=-0.3" --steps tools/engine-sites.mjs
const SITES = [['town', 0, 150, 280, Math.PI, -.35], ['volcano', 380, 260, -380, 2.4, -.1], ['sea', 60, 70, 760, 0.1, -.12], ['castle', 330, 150, -150, 2.3, -.25]];
export default async ({ ev, shot, sleep, log }) => {
  for (const [n, x, y, z, yaw, pitch] of SITES) {
    await ev(`KG.warp(${x}, ${y}, ${z}, ${yaw}, ${pitch}); 1`);
    const t0 = Date.now(); for (let i = 0; i < 200; i++) { const r = await ev('K.world.stats.queue + K.world.stats.busy'); if (r === 0 && K_ok(i)) break; await sleep(100); }
    function K_ok(i) { return i > 5; }
    await sleep(700);
    log(n, 'settled in', Date.now() - t0, 'ms', await ev('JSON.stringify({q:K.world.stats, light:K.world.lightAt(' + x + ',' + (y - 20) + ',' + z + '), fps: K.gfx.stats.fps, ms: K.gfx.stats.ms})'));
    await shot('shots/engine-' + n + '.png');
  }
};
