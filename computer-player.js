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
      const priority = category => {
        const viable = candidates(categories[category], category, observations);
        const singles = new Set(observations.filter(card => card[0] === category && viable.includes(card[1]))
          .map(card => card[1])).size;
        return (counts[category] - 1 + (difficulty === 'hard' ? singles : 0)) / costs[category];
      };
      legal.sort((a, b) => priority(b) - priority(a));
    }
    return legal[0];
  }

  function accusation(categories, observations, shuffle) {
    return categories.map((options, category) => shuffle(candidates(options, category, observations))[0] ?? 0);
  }

  function clockEvidence(sampled, observations, difficulty, shuffle) {
    const choices = shuffle([...new Set(sampled.map(card => card[1]))]);
    if (difficulty === 'hard') {
      const newCopies = choice => sampled.filter(card => card[1] === choice &&
        !observations.some(known => known[0] === card[0] && known[1] === card[1] && known[2] === card[2])).length;
      choices.sort((a, b) => newCopies(b) - newCopies(a));
    }
    return sampled.filter(card => card[1] === choices[0]);
  }

  return { investigation, accusation, clockEvidence };
})();
