# Assign Contributors

[![Release](https://img.shields.io/github/v/release/nkoji21/assign-contributors)](https://github.com/nkoji21/assign-contributors/releases)
[![Marketplace](https://img.shields.io/badge/marketplace-Assign%20Contributors-blue)](https://github.com/marketplace/actions/assign-contributors)

![Three commits by alice, bob, and carol. Each line goes from a commit to its author in the Assignees list.](.github/thumbnail.png)

No more clicking "assign yourself". This action assigns a pull request to **everyone who wrote a commit in it**.

When a new person pushes a commit to the pull request, the action adds that person too.

## Usage

Create `.github/workflows/assign-contributors.yml`:

```yaml
name: Assign contributors

on:
  pull_request:
    types: [opened, reopened, synchronize]

permissions: {}

concurrency:
  group: ${{ github.workflow }}-${{ github.event.pull_request.number }}
  cancel-in-progress: true

jobs:
  assign:
    # Skip pull requests from forks.
    if: github.event.pull_request.head.repo.full_name == github.repository
    runs-on: ubuntu-slim
    timeout-minutes: 3
    permissions:
      pull-requests: write
    steps:
      - uses: nkoji21/assign-contributors@7098023849f1a9a0d20b8eca8b6554dc6f723cb3 # v1.0.0
```

The long value is the commit SHA of the [release](https://github.com/nkoji21/assign-contributors/releases). A SHA always points to the same code.

## Inputs

| Name | Default | Description |
| --- | --- | --- |
| `token` | `${{ github.token }}` | GitHub token. It needs `pull-requests: write`. |

## How it works

- It keeps the current assignees and adds only the missing authors.
- It skips bots and commits without a GitHub account.
- It does not add people in `Co-authored-by`.
- It does not support pull requests from forks. GitHub gives them a read-only token.
- If you remove an author by hand, the next push adds that person again.

GitHub has some limits. The action shows a warning when it reaches one of them.

- A pull request can have up to 10 assignees.
- The action can check up to 250 commits.
- GitHub cannot assign everyone. For example, a person without access to the repository may need to [comment on the pull request first](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/assigning-issues-and-pull-requests-to-other-github-users).

## Security

- The action has no npm packages and no build step. The code in [`src`](src) is the code that runs.
- It only calls the GitHub API. It does not download or run code from the pull request.

To report a security problem, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
