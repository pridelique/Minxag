import { sceneSvg, type SceneName } from '../../src/scenes/illustrations';

const SWATCHES: [string, string, string][] = [
  ['Ink', '#2E3A4B', 'All text. 11.3:1 on paper'],
  ['Pine', '#3F6B45', 'Primary buttons. 6.2:1 with white'],
  ['Meadow', '#7FAE6E', 'Progress, checks, habit days'],
  ['Sky', '#A9D3EC', 'Skies, focus calendar levels'],
  ['Apricot', '#F2B880', 'Warm light, lanterns, coins'],
  ['Blossom', '#F2C4CE', 'Very important, highlights'],
  ['Paper', '#FFFDF8', 'Cards and reading surfaces'],
  ['Mist', '#F1F5EF', 'Page background'],
];

const PAGES: [string, SceneName, string][] = [
  ['Sign in', 'dawn', 'Dawn on a hilltop with one tree. The start of the day, quiet and hopeful.'],
  ['Dashboard', 'meadow', 'An open meadow under a big sky. Bright and airy for a quick overview; a ladybird hides in the grass.'],
  ['Focus', 'study', 'A window seat in a study room in late afternoon. Calm, warm and free of clutter; a cat naps on the sill.'],
  ['To-do', 'kitchen', 'A kitchen in morning light, jars on the shelf. Everyday tasks, a fresh start.'],
  ['Calendar', 'living', 'A living room with a wall calendar and a big plant. Grid-heavy page, so the scene stays soft.'],
  ['Habits', 'garden', 'A vegetable garden with rows of seedlings. Habits are tended a day at a time; a snail keeps watch.'],
  ['Rewards', 'festival', 'A night festival with lanterns and stalls. Treats you earned; fireflies drift by.'],
  ['Vision board', 'field', 'A flower field under a wide sky with butterflies. Dreams and room to imagine.'],
  ['Countdowns', 'seaside', 'The seaside with a lighthouse and a boat on the horizon. Something ahead, getting closer.'],
  ['Letters', 'hill', 'A hill at sunset with a little postbox. Writing to the person you will become.'],
  ['Notes', 'library', 'A quiet library with tall bookshelves. The most reading-heavy page gets the calmest room.'],
  ['Settings', 'attic', 'An attic workshop with a round window. Practical, tucked away.'],
];

document.querySelectorAll<HTMLElement>('[data-scene]').forEach((el) => {
  el.innerHTML = sceneSvg(el.dataset.scene as SceneName);
});

document.getElementById('swatches')!.innerHTML = SWATCHES.map(
  ([n, hex, use]) => `<div class="sw"><i style="background:${hex}"></i><div><b>${n}</b><span>${hex}</span><br><span>${use}</span></div></div>`,
).join('');

document.getElementById('scenes')!.innerHTML = PAGES.map(
  ([page, scene, why]) => `<div class="sc"><div class="scene">${sceneSvg(scene)}</div><div class="txt"><div class="page">${page}</div><p>${why}</p></div></div>`,
).join('');
