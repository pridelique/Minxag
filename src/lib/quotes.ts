export const QUOTES: { text: string; author: string }[] = [
  { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { text: 'It always seems impossible until it is done.', author: 'Nelson Mandela' },
  { text: 'Well begun is half done.', author: 'Aristotle' },
  { text: 'Quality is not an act, it is a habit.', author: 'Will Durant' },
  { text: 'You do not rise to the level of your goals. You fall to the level of your systems.', author: 'James Clear' },
  { text: 'Discipline is choosing between what you want now and what you want most.', author: 'Abraham Lincoln (attributed)' },
  { text: 'Small deeds done are better than great deeds planned.', author: 'Peter Marshall' },
  { text: 'The expert in anything was once a beginner.', author: 'Helen Hayes' },
  { text: 'Focus on being productive instead of busy.', author: 'Tim Ferriss' },
  { text: 'What we fear doing most is usually what we most need to do.', author: 'Tim Ferriss' },
  { text: 'Do the hard jobs first. The easy jobs will take care of themselves.', author: 'Dale Carnegie' },
  { text: 'Success is the sum of small efforts, repeated day in and day out.', author: 'Robert Collier' },
  { text: 'Lost time is never found again.', author: 'Benjamin Franklin' },
  { text: 'Concentrate all your thoughts upon the work at hand.', author: 'Alexander Graham Bell' },
  { text: 'A year from now you may wish you had started today.', author: 'Karen Lamb' },
  { text: 'You have potential. Do not let it go to waste.', author: 'minxag' },
];

export function randomQuote(exclude?: string) {
  const pool = QUOTES.filter((q) => q.text !== exclude);
  return pool[Math.floor(Math.random() * pool.length)];
}

export function quoteOfDay(day: string) {
  let h = 0;
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return QUOTES[h % QUOTES.length];
}
