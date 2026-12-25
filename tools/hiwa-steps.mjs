// hiwa town look-around: free camera views at several times (12-hiwa.js / 11-town.js owner)
export default async ({ ev, shot, sleep, log }) => {
  const run = async s => { for (let i = 0; i < s * 4; i++) { await ev('KG.step(.25)'); await sleep(20); } };
  const V = [['basket', 22, 112, 22, -2.36, .45, 17.67], ['cause-e', 30, 67.7, 0, 1.57, -.05, 10], ['cause-back', 96, 67.7, 0, -1.57, 0, 17.67],
    ['wheel', -4, 72, -124, 2.3, -.15, 10], ['stream', 0, 100, -95, 3.14, -.55, 10], ['street', 150, 77.7, 0, 1.57, 0, 10],
    ['roof', 146, 92, 24, 1.9, -.4, 17.67], ['street-n', 150, 77.7, 0, 1.57, 0, 21.5], ['west', -150, 77.7, 0, -1.57, 0, 17.67], ['plaza', 0, 70, 60, 3.14, -.1, 21.5]];
  for (const [n, x, y, z, yaw, pitch, t] of V) {
    await ev(`K.flags.at=[${x},${y},${z}];K.cam.yaw=${yaw};K.cam.pitch=${pitch};K.flags.yaw=${yaw};K.flags.pitch=${pitch};K.game.time=${t};1`);
    await run(3); await shot(`shots/hiwa-v-${n}.jpg`);
  }
};
