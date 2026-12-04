# Change Process

This document sets out how every change to the site is made: first the principles that hold for every change, then the stages each change passes through.

## Principles

1. Read before writing. The code and documents for the area are read before they are changed or described.
2. Every claim is checked against the code, a test run or, for an outside fact, its source.
3. The invariants in the [architecture](architecture.md) are the contract. A change that breaks one needs a decision record first.
4. Every test guards something. With the change removed, its test is confirmed to fail, and the change is then put back.
5. The full set of checks passes before a change is merged, not only the new tests.
6. No decision is taken silently and no content is added unrequested. Anything unknown is raised, not assumed.
7. Documentation is part of done. Documents change in the same branch as the behaviour they describe.
8. No file, path or commit names the tools used to produce the work.

## Stages

Every change is made on its own branch, named after its task, and each commit message starts with the task's reference.

| Stage | What happens | Passes when |
|---|---|---|
| 1. Design | The task and what it serves are named, and the code it touches is read | The invariants are kept, or a decision record is agreed |
| 2. Build | The change is committed on its branch, with tests for it | Tests are written for the change |
| 3. Verify | `npm run check:docs` and `npm run verify` are run | Both pass locally |
| 4. Review | The output is checked in a browser, and every changed line is read with `git diff main` | The change is accepted |
| 5. Push | The branch is pushed, and the pipeline runs every check on it | The checks pass on the branch |
| 6. Merge | `main` is fast-forwarded to the branch with `git merge --ff-only`, and pushed | GitHub accepts the push, because the commit's checks have passed |
| 7. Record | `CHANGELOG.md`, the index and the decisions record are brought up to date, in the same branch | The documentation check passes |

A fast-forward merge puts on `main` the same commit that the pipeline has already checked, so what goes live is exactly what was tested.
