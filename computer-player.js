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

  function combinations(n, k) {
    if (k < 0 || k > n) return 0;
    let count = 1;
    for (let i = 1; i <= k; i++) count = count * (n - i + 1) / i;
    return count;
  }

  // With k remaining options there are exactly k-1 unobserved, decisive B copies.
  // Random hand draws are without replacement. This estimates gain from the
  // public deck composition and the actor's current hand only.
  function expectedGain(possible, outside, sample) {
    const knownSample = Math.min(outside, sample);
    const total = combinations(outside, knownSample);
    const useful = possible - 1;
    let gain = 0;
    for (let found = 1; found <= Math.min(useful, knownSample); found++) {
      const chance = combinations(useful, found) * combinations(outside - useful, knownSample - found) / total;
      gain += chance * (1 / (possible - found) - 1 / possible);
    }
    return gain;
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
        const available = categories[room].length * 2 - 1 - ownCards;
        if (available < possible - 1) continue;
        const focus = state.specialty === room && !plan.neighbor ? 1 : 0;
        const sample = plan.limit + focus;
        const neighborWeight = plan.neighbor ? .76 : 1;
        const clockWeight = plan.clock ? (difficulty === 'hard' ? .86 : .74) : 1;
        const gain = (difficulty === 'hard'
          ? expectedGain(possible, available, sample)
          : (possible - 1) * sample / (available * possible))
          * neighborWeight * clockWeight;
        options.push({ room, type, cost: plan.cost, gain });
      }
    }
    if (state.remaining >= 2 && state.hand.length && !used.has('trade')) {
      const offer = state.hand.findIndex(card => card[2] === 0);
      const unresolved = odds.reduce((sum, values) => sum + Math.max(0, values.filter(Boolean).length - 1), 0);
      if (unresolved) options.push({ room: state.room, type: 'trade', offer: Math.max(0, offer), cost: 2,
        gain: (difficulty === 'hard' ? odds.reduce((sum, row) => {
          const possible = row.filter(Boolean).length;
          return sum + (possible > 1 ? 1 / possible : 0);
        }, 0) : unresolved / 4) / (45 - state.hand.length) });
    }
    const ordered = shuffle(options);
    if (difficulty === 'easy') {
      // Prefer a simple investigation in the current carriage when it happens
      // to lead the shuffled shortlist. Other choices still compete naturally.
      const nearby = ordered.slice(0, 3).find(option => option.room === state.room && option.type === 'investigate');
      return nearby || ordered[0];
    }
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
    if (difficulty !== 'easy') {
      const remaining = candidates([0, 1, 2, 3, 4], 4, observations);
      const value = choice => {
        if (!remaining.includes(choice)) return 0;
        return sampled.some(card => card[1] === choice && card[2] === 1) ? 2 : 1;
      };
      choices.sort((a, b) => value(b) - value(a));
    }
    return sampled.filter(card => card[1] === choices[0]);
  }

  return { probabilities, choose, accusation, clockEvidence };
})();
