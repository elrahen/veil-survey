// The discovery log: the running record of what the survey found, and the
// discovery card that lands when a scan completes. Entries are plain text so
// the renderer and the end-of-mission report share them.

export function createLog() {
  return { entries: [] };
}

/** Append an entry. `sol` is the mission day, `kind` one of find|fuel|warn|info. */
export function addEntry(log, sol, kind, text) {
  log.entries.push({ sol, kind, text });
  if (log.entries.length > 40) log.entries.shift();
}

/** The newest entries first, at most `count`, for the on-screen log panel. */
export function recentEntries(log, count) {
  return log.entries.slice(-count).reverse();
}

/** The card shown when a scan completes: title, kind line and the finding. `next`
 * is the next unscanned site, whose hint points the player onward. */
export function discoveryCard(target, next) {
  const rewards = [];
  rewards.push(`+${target.dataValue} survey data`);
  if (target.salvage > 0) rewards.push(`+${target.salvage} salvage`);
  if (target.fuel > 0) rewards.push(`+${target.fuel} fuel`);
  return {
    title: `${target.name} surveyed`,
    kind: target.kind,
    note: target.note,
    rewards: rewards.join('  ·  '),
    hint: next ? `Next signal: ${next.name} — ${next.hint}` : 'Survey complete. Every site is charted.',
  };
}
