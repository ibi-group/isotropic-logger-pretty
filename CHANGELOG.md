# isotropic-logger-pretty Changelog

## 0.6.0 - 2026-12-29

### Added

**A command for reading logs.** A server usually writes its log as JSON. The `isotropic-logger-pretty` command prints it for humans:

```bash
# The output of a program
node server.js | npx isotropic-logger-pretty

# Only the warnings and errors in a file
npx isotropic-logger-pretty --level warn server.log
```

**The `level` option** leaves out records below a level, such as `'warn'` or `40`.

**The `color` option** turns colors on or off. With `'auto'`, it depends on the terminal and on the `FORCE_COLOR` and `NO_COLOR` environment variables. The default is `true`, as before.

### Fixed

**A log from another program doesn't cause a crash.** A JSON line without a `time`, or one that isn't an object, such as `null`, threw an error. Now a missing `time` or `level` is left out, a `time` that isn't a timestamp is printed as it is, and so is a line that isn't an object.

- Characters like `ö` or `€` were sometimes garbled when another stream was piped into this one.
- When the output was read slowly, everything was kept in memory. The stream waits now.
- A `%s` in the message of a record without a `time` and `level` was replaced with the other fields.

### Changed

- Depends on `isotropic-error`.
- Fixed the license link in the README. It pointed to a file that doesn't exist.
- Recommends `node ^26.15.1` / `npm ^11.21.3`.

### Internal

- The `lint` script includes `package.json`.

## 0.5.1 - 2026-08-23

### Changed

- Recommends `node ^26.7.0` / `npm ^11.19.0`.
- `repository` now uses npm's preferred object form with explicit `type` and `url` properties rather than the `github:` shorthand. This is package metadata only.

No runtime behavior changed in this release.

## 0.5.0 - 2026-07-15

This release renames the package and changes what it is. `bunyan-stream-isotropic` is deprecated and replaced with `isotropic-logger-pretty`.

### Breaking changes

**The package was renamed from `bunyan-stream-isotropic` to `isotropic-logger-pretty`.** Nothing will be published to `bunyan-stream-isotropic` at 0.5.0 or later. You must change the package name in your `package.json` and every import.

```bash
npm uninstall bunyan-stream-isotropic
npm install isotropic-logger-pretty
```

**The entry point moved** from `lib/bunyan-stream-isotropic.js` to `lib/logger-pretty.js`. Deep imports into the old path will not resolve.

**The export changed from a Bunyan stream object to a `Writable` stream constructor.** Previously the default export was a plain object with a `write(record)` method, matching Bunyan's raw-stream interface, and it was registered through Bunyan's stream configuration. It is now a constructor, built with `isotropic-make` on top of `node:stream` `Writable`, that you instantiate and assign to the logger's `outputStream`:

```javascript
// Before
import _bunyanStreamIsotropic from 'bunyan-stream-isotropic';

const _logger = _Bunyan.createLogger({
    name: 'app',
    streams: [{
        level: 'info',
        stream: _bunyanStreamIsotropic,
        type: 'raw'
    }]
});

// After
import _logger from 'isotropic-logger';
import _LoggerPretty from 'isotropic-logger-pretty';

_logger.outputStream = _LoggerPretty();
```

Because `isotropic-logger` is a shared singleton, assigning `outputStream` once at your entry point affects every module that logs through it.

**It consumes pino NDJSON rather than Bunyan record objects.** The stream now receives serialized newline-delimited JSON, buffers partial lines across chunk boundaries, parses each complete line, and flushes any trailing buffered content on `_final`. A line that fails to parse as JSON is printed verbatim rather than being dropped, so non-JSON output interleaved on the same stream still appears.

This follows from `isotropic-logger` 0.5.0's move from Bunyan to pino. The two packages are versioned together and should be upgraded together.

**`bunyan`, `chalk`, and `moment-timezone` were removed as dependencies.** Colorization now uses `styleText` from `node:util`, and timestamp formatting uses `Temporal`. The dependency footprint drops to `isotropic-console`, `isotropic-make`, and `isotropic-value-to-source`.

#### Migration

1. Replace the dependency: uninstall `bunyan-stream-isotropic`, install `isotropic-logger-pretty`.
2. Update imports to the new package name.
3. The default export is now a constructor, so call it.
4. Replace Bunyan stream registration with `_logger.outputStream = _LoggerPretty()`.
5. Upgrade `isotropic-logger` to 0.5.0 at the same time. This formatter no longer understands Bunyan records.

### Changed

- The output shape is preserved: `[YYYY-MM-DD hh:mm:ss.SSS AM] LEVEL: Message {additional data}`, with the error stack printed on following lines. Level colors and the timestamp format match the previous release.
- Timestamps accept either an epoch-millisecond number or an ISO string, are converted through `Temporal.Instant`, and are rendered in the system time zone.
- `description` rewritten and `keywords` expanded.
- Recommends `node ^26.5.0` / `npm ^11.17.0`.

### Internal

- Test suite migrated from Mocha to the built-in `node --test` runner.
- The Babel toolchain and build scripts were removed.
- The source moved from `js/` to `lib/`.
- `isotropic-dev-dependencies` bumped to `~0.4.0`.
- `isotropic-console` bumped to `~0.4.0`.
- `isotropic-value-to-source` bumped to `~0.10.0`.

## 0.4.0 - 2025-06-18 *(as `bunyan-stream-isotropic`)*

### Changed

Dependency bumps only.

## 0.3.1 - 2025-04-10 *(as `bunyan-stream-isotropic`)*

### Changed

- A comprehensive README was added.
- `eslint` pinned at `~9.8.0` as a direct dev dependency.
- `isotropic-dev-dependencies` bumped to `~0.3.1`.
- `isotropic-console` bumped to `~0.3.1`.
- `isotropic-value-to-source` bumped to `~0.9.1`.

No runtime behavior changed in this release.

## 0.3.0 - 2024-07-30 *(as `bunyan-stream-isotropic`)*

### Breaking changes

**The package is now an ES module.** `"type": "module"` was added to `package.json`. CommonJS consumers can no longer `require('bunyan-stream-isotropic')`.

**`chalk` was upgraded from 4 to 5**, which is itself ESM-only. Color output is unchanged.

### Changed

- Simplified the error-stack handling branch in the formatter. Output is unchanged.
- `moment-timezone` bumped to `~0.5.45`.
- `isotropic-console` bumped to `~0.3.0`.
- `isotropic-value-to-source` bumped to `~0.9.0`.
- ESLint moved to flat config.
- Coverage tooling switched from `nyc` to `c8`.
- `repository` given an explicit `github:` prefix.
- Recommends `node ^22.5.1` / `npm ^10.8.2`,

## 0.2.0 - 2021-02-22 *(as `bunyan-stream-isotropic`)*

### Changed

- The entire dev toolchain was replaced by a single `isotropic-dev-dependencies` dev dependency.
- `bunyan` bumped to `~1.8.15`.
- `moment-timezone` bumped to `~0.5.33`.
- Recommends `node ^14.15.5` / `npm ^7.5.4`.

No runtime behavior changed in this release.

## 0.1.0 - 2020-07-27 *(as `bunyan-stream-isotropic`)*

Initial release.

- Default export is a Bunyan raw-stream object with a `write(record)` method.
- Renders each record as `[YYYY-MM-DD hh:mm:ss.SSS AM] LEVEL: Message {additional data}`, with the level name colorized by severity through `chalk` and the message in bold.
- Bunyan's own bookkeeping fields (`hostname`, `level`, `msg`, `name`, `pid`, `time`, `v`) are omitted from the details object; everything else on the record is pretty-printed with `isotropic-value-to-source`.
- An `error` field is summarized into `code`, `details`, `message`, `name`, and `signal`, with its stack printed on subsequent lines, whether the stack is a string, an array of lines, or some other value.
- Writes through `isotropic-console`, so output uses the deep, sorted, unabridged inspection settings.
- Depends on `bunyan`, `chalk`, `isotropic-console`, `isotropic-value-to-source`, and `moment-timezone`.
- Recommends `node ^12.18.3` / `npm ^6.14.6`.
