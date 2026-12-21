// Cycle detection for plan step dependencies.
//
// Steps and their dependsOn links form a directed graph. A cycle (A needs B, B needs A)
// would lock those steps forever, so a plan with a cycle must be rejected.
//
// Algorithm: depth-first search with three colours.
//   WHITE = not visited yet
//   GRAY  = on the current DFS path (we are "inside" it)
//   BLACK = fully explored, no cycle through it
// Reaching a GRAY node again means we walked in a circle → cycle found.
// Runs in O(steps + dependencies).

const WHITE = 0;
const GRAY = 1;
const BLACK = 2;

/**
 * @param {number[][]} dependsOn dependsOn[i] = indexes of the steps that step i depends on
 * @returns {number[] | null} the cycle as a list of indexes (first === last), or null
 *   e.g. [0, 2, 1, 0] means step 0 depends on 2, 2 depends on 1, 1 depends on 0.
 */
function findCycle(dependsOn) {
  const color = new Array(dependsOn.length).fill(WHITE);
  const path = []; // the current DFS path, used to report the cycle

  function visit(node) {
    color[node] = GRAY;
    path.push(node);

    for (const next of dependsOn[node]) {
      if (color[next] === GRAY) {
        // `next` is already on the path: the cycle is from `next` to here, then back.
        return [...path.slice(path.indexOf(next)), next];
      }
      if (color[next] === WHITE) {
        const cycle = visit(next);
        if (cycle) return cycle;
      }
    }

    path.pop();
    color[node] = BLACK;
    return null;
  }

  for (let node = 0; node < dependsOn.length; node++) {
    if (color[node] === WHITE) {
      const cycle = visit(node);
      if (cycle) return cycle;
    }
  }
  return null;
}

module.exports = { findCycle };
