# LifePack task packages

Task Track implementations belong in `lifepacks/<package>/`. A LifePack can contain one or more tasks, each under `tasks/<task-id>/`, together with personal context, initial App state, reference solutions, grading and execution evidence. Reusable Environment implementations live in [`apps/`](../apps/); `apps/tasks/` is the personal to-do App.

The [`offer-start-date` format example](../examples/lifepacks/offer-start-date/README.md) lives under `examples/lifepacks/`.

- **Design a task:** start with the [Task proposal](../proposals/templates/task-proposal.md) and [contribution workflow](../CONTRIBUTING.md).
- **Deliver a package:** follow the [LifePack 1.0 format](../docs/lifepack-task-format.md), including a manifest and pinned dependencies.
- **Run the example:** follow its [run instructions](../examples/lifepacks/offer-start-date/README.md#run-it) using the experimental [Harbor adapter](../scripts/lifepack/README.md).
- **Qualify a task:** submit the [required validation evidence](../CONTRIBUTING.md#task-difficulty-and-validation). Placement in this directory alone does not establish acceptance.
