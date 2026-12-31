# Contributing

Thank you for your help! For a big change, please open an issue first.

## Tests

You need Node.js 24 or later. There is nothing to install.

```sh
node --test
```

Please add a test when you change how the action works.

## Code

- Do not add npm packages. The action uses only Node.js features.
- I format the code with the default settings of [Biome](https://biomejs.dev). You do not have to use it.

## Files

| File | Role |
| --- | --- |
| `src/index.mjs` | Starts the action |
| `src/config.mjs` | Reads the settings from the runner |
| `src/assign-contributors.mjs` | Decides who to add |
| `src/authors.mjs` | Finds authors in the commits |
| `src/github.mjs` | Calls the GitHub API |
| `src/logger.mjs` | Writes logs |

## Release

1. Check that CI passes on `main`.
2. Create a release on GitHub with a new tag, like `v1.0.0`.

Release tags never move.
