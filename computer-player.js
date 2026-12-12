/* The planner receives only public options and the acting player's observations. */
const MidnightComputer = (() => {
  function candidates(options, category, observations) {
    return options.map((_, option) => option).filter(option => {
      const copies = new Set(observations.filter(card => card[0] === category && card[1] === option)
        .map(card => card[2]));
      return copies.size < 2;
    });
  }

  function investigation(categories, observations, remaining, visited, difficulty, shuffle) {
    const { costs } = MidnightRules;
    const counts = categories.map((options, category) => candidates(options, category, observations).length);
    const legal = shuffle(categories.map((_, category) => category)).filter(category =>
      costs[category] <= remaining && !visited.includes(category) && counts[category] > 1
    );
    if (difficulty !== 'easy') {
      legal.sort((a, b) => (counts[b] - 1) / costs[b] - (counts[a] - 1) / costs[a]);
    }
    return legal[0];
  }

  function accusation(categories, observations, shuffle) {
    return categories.map((options, category) => shuffle(candidates(options, category, observations))[0] ?? 0);
  }

  return { investigation, accusation };
})();
