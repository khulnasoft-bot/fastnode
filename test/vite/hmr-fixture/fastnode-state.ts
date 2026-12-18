// Module-scoped state of a fastnode module that nothing else in the fixture
// imports. A reload triggered by an unrelated file must not re-evaluate
// (and therefore reset) it.
const g = globalThis as { __fastNodeEvals?: number };

export const fastNodeEvals = (g.__fastNodeEvals = (g.__fastNodeEvals ?? 0) + 1);
