/* The planner receives only public options and the acting player's observations. */
const MidnightComputer = (() => {
  function candidates(options, category, observations) {
    return options.map((_, option) => option).filter(option => {
      // In Kunnel the B copy of the solution is the one withheld by the deal.
      return !observations.some(card => card[0] === category && card[1] === option && card[2] === 1);
    });
  }

  function probabilities(categories, observations) {
    return categories.map((options, category) => {
      const possible = candidates(options, category, observations);
      return options.map((_, option) => possible.includes(option) ? 1 / possible.length : 0);
    });
  }

  function choose(categories, state, difficulty, shuffle) {
    const used = new Set(state.used);
    const odds = probabilities(categories, state.observations);
    const options = [];
    for (const room of categories.keys()) {
      for (const type of ['investigate', 'neighbor']) {
        const plan = MidnightRules.investigation(type, room, state.remaining,
          (category, method) => used.has(category + ':' + method));
        if (!plan) continue;
        const possible = odds[room].filter(Boolean).length;
        if (possible < 2) continue;
        const ownCards = state.hand.filter(card => card[0] === room).length;
        const available = Math.max(1, categories[room].length * 2 - 1 - ownCards);
        const sample = plan.clock ? 1.35 : plan.neighbor ? .5 : plan.limit;
        const gain = Math.log2(possible / (possible - 1)) * (possible - 1) * sample / available;
        options.push({ room, type, cost: plan.cost, gain });
      }
    }
    if (state.remaining >= 2 && state.hand.length && !used.has('trade')) {
      const offer = state.hand.findIndex(card => card[2] === 0);
      const unresolved = odds.reduce((sum, values) => sum + Math.max(0, values.filter(Boolean).length - 1), 0);
      if (unresolved) options.push({ room: state.room, type: 'trade', offer: Math.max(0, offer), cost: 2, gain: unresolved / 40 });
    }
    const ordered = shuffle(options);
    if (difficulty === 'easy') return ordered[0];
    if (difficulty === 'normal') return ordered.sort((a, b) => b.gain / b.cost - a.gain / a.cost)[0];
    // Evaluate the remaining turn as a small 0/1 knapsack. Replan after each clue.
    const best = Array.from({ length: state.remaining + 1 }, () => ({ value: 0, first: undefined }));
    for (const option of ordered) {
      for (let time = state.remaining; time >= option.cost; time--) {
        const tail = best[time - option.cost];
        const value = tail.value + option.gain;
        if (value <= best[time].value) continue;
        const first = !tail.first || option.gain / option.cost > tail.first.gain / tail.first.cost ? option : tail.first;
        best[time] = { value, first };
      }
    }
    return best[state.remaining].first;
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

  return { probabilities, choose, accusation, clockEvidence };
})();
