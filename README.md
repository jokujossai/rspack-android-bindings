# @jokujossai/rspack-android-bindings

Android ARM64 bindings for Rspack bundler, built using GitHub Actions.

## Overview

This project provides automated builds of Rspack native bindings for Android aarch64 architecture. The build process uses GitHub Actions to compile the Rust-based Rspack bundler for Android devices.

## Build Status

The workflow triggers on:
- Push to any branch
- Pull requests to main branch
- Manual workflow dispatch

## Architecture

- **Target**: `aarch64-linux-android`
- **NDK Version**: r25c
- **Minimum Android API**: 21

## How It Works

1. The workflow reads the `version` field from `package.json`
2. Sets up Android NDK and Rust toolchain
3. Clones the official Rspack repository at the specified version
4. Configures the build for Android target
5. Builds the native binding
6. On `main`, creates a GitHub release `v<version>` with `rspack.android-arm64.node` and its `.sha256` as assets

## Usage

```sh
npm install @rspack/core@2.3.7 github:jokujossai/rspack-android-bindings#v2.3.7
# or
pnpm add @rspack/core@2.3.7 github:jokujossai/rspack-android-bindings#v2.3.7
```

The bindings version must match `@rspack/core`. On Android ARM64 the `postinstall` script downloads the binding from the matching GitHub release, verifies its checksum and copies it into `@rspack/binding` (npm and pnpm layouts are supported). On other platforms it does nothing.

Recent package managers block dependency install scripts (and npm 12 also git dependencies) by default:

- **npm 12+**: add `allow-git=root` to the project's `.npmrc` and allow the script in `package.json`:
  ```json
  "allowScripts": { "github:jokujossai/rspack-android-bindings": true }
  ```
- **pnpm 10+**: run `pnpm approve-builds` after installing.

## Development

To update the Rspack version:
1. Edit `package.json` and update the `version` field
2. Push changes to trigger a new build

## Requirements

The GitHub Actions workflow handles all dependencies automatically:
- Ubuntu latest
- Android NDK r25c
- Rust stable toolchain
- pnpm

## License

MIT