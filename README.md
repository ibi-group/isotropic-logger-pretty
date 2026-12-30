# isotropic-logger-pretty

[![npm version](https://img.shields.io/npm/v/isotropic-logger-pretty.svg)](https://www.npmjs.com/package/isotropic-logger-pretty)
[![License](https://img.shields.io/npm/l/isotropic-logger-pretty.svg)](https://github.com/ibi-group/isotropic-logger-pretty/blob/main/LICENSE.md)
![](https://img.shields.io/badge/tests-passing-brightgreen.svg)
![](https://img.shields.io/badge/coverage-100%25-brightgreen.svg)

Human-readable pretty-printer for [isotropic-logger](https://github.com/ibi-group/isotropic-logger). It turns the logger's JSON records into formatted, colorized console output with timestamps, colored log levels, and structured data, ideal for command-line tools and local development.

> This package was previously published as `bunyan-stream-isotropic`. It has been rebuilt for the pino-based isotropic-logger and renamed; `bunyan-stream-isotropic` is deprecated.

## Why Use This?

- **One-Call Setup**: A single assignment switches the shared logger to human-readable output.
- **Readable Logs**: Transforms JSON records into formatted console output that's easy to scan.
- **Colored Output**: Color-codes log levels using Node's built-in `util.styleText`, no third-party color dependency.
- **Timestamp Formatting**: Displays timestamps in a friendly `YYYY-MM-DD hh:mm:ss.SSS A` format using the Temporal API.
- **Structured Data**: Renders additional data fields with `isotropic-value-to-source`.
- **Error Details**: Special handling for error objects, including stack traces.
- **No Truncation**: Built on [isotropic-console](https://github.com/ibi-group/isotropic-console) so deep objects and long stacks are printed in full.
- **Command Line**: Reads a log from a file or from another program.

## Installation

```bash
npm install isotropic-logger-pretty
```

## Usage

The simplest way to use this package is to assign `outputStream` once, typically at the entry point of a command-line tool. Because isotropic-logger is a shared singleton, this affects every module that logs through it:

```javascript
import _logger from 'isotropic-logger';
import _LoggerPretty from 'isotropic-logger-pretty';

_logger.outputStream = _LoggerPretty();

// Basic logging
_logger.info('Application started');

// Logging with additional data
_logger.info({
    action: 'login',
    status: 'success',
    user: 'john'
}, 'User logged in');

// Logging errors
import _Error from 'isotropic-error';

try {
    throw _Error({
        message: 'Something went wrong'
    });
} catch (error) {
    _logger.error({
        error
    }, 'Operation failed');
}
```

### Options

- **color** (Boolean or `'auto'`, optional): Whether to use colors. With `'auto'`, it depends on the terminal and on the `FORCE_COLOR` and `NO_COLOR` environment variables. Default: `true`
- **level** (Number or String, optional): Records below this level are left out, for example `'warn'` or `40`. By default, every record is printed.

```javascript
_logger.outputStream = _LoggerPretty({
    color: 'auto',
    level: 'warn'
});
```

## Output Format

The formatter produces log entries with the following shape:

```
[YYYY-MM-DD hh:mm:ss.SSS A] LEVEL: Message {additional data}
```

For example:

```
[2026-06-15 02:37:42.123 PM] INFO: User logged in {
    action: 'login',
    status: 'success',
    user: 'john'
}
```

Errors also display their stack traces on the following lines:

```
[2026-06-15 02:38:15.456 PM] ERROR: Operation failed {
    error: {
        message: 'Something went wrong'
    }
}
Error: Something went wrong
    at Object.<anonymous> (/app/example.js:10:11)
    ...
```

## Log Level Colors

Each log level is displayed with a different color for better visibility:

- `TRACE`: White
- `DEBUG`: Yellow
- `INFO`: Cyan
- `WARN`: Magenta
- `ERROR`: Red
- `FATAL`: Inverse (reversed foreground and background)

Custom (unrecognized) log levels are displayed in bold as `LVL <number>`.

## Lines from Other Sources

Everything that is written to the stream is printed, even if it didn't come from isotropic-logger:

- A line that isn't a JSON object is printed as it is.
- A record without a `time` or `level` is printed without that part.
- A `time` that isn't a timestamp is printed as it is.

The `level` option doesn't leave out lines and records without a level.

## Data Field Serialization

Additional data fields are formatted with `isotropic-value-to-source` for consistent, readable output:

```javascript
_logger.info({
    request: {
        duration: 123,
        method: 'POST',
        path: '/api/users'
    },
    response: {
        status: 201
    }
}, 'API request processed');
```

Output:

```
[2026-06-15 02:40:23.789 PM] INFO: API request processed {
    request: {
        duration: 123,
        method: 'POST',
        path: '/api/users'
    },
    response: {
        status: 201
    }
}
```

## Command Line

A server usually writes its log as JSON. The `isotropic-logger-pretty` command prints it for humans:

```bash
# The output of a program
node server.js | npx isotropic-logger-pretty

# A file
npx isotropic-logger-pretty server.log

# Only warnings and errors
npx isotropic-logger-pretty --level warn server.log

# New records of a file
tail -f server.log | npx isotropic-logger-pretty
```

- With more than one file, they're printed one after the other. The name `-` is the standard input.
- `--level` or `-l` leaves out records below a level: `trace`, `debug`, `info`, `warn`, `error`, `fatal`, or a number.
- There are only colors if the output is a terminal. Use the `FORCE_COLOR` environment variable to keep them: `FORCE_COLOR=1 npx isotropic-logger-pretty server.log | less -R`
- Ctrl+C lets the program that writes the log finish, so its last records are printed too.

## Migrating from bunyan-stream-isotropic

This package replaces `bunyan-stream-isotropic`. The visible output is the same, but it is wired up differently because isotropic-logger is now based on pino rather than Bunyan:

- **Enable with one assignment.** Instead of clearing `logger.streams` and calling `logger.addStream({ type: 'raw', stream })`, assign to `_logger.outputStream`.
- **No color dependency.** Coloring now uses Node's built-in `util.styleText` instead of chalk.
- **Temporal timestamps.** Timestamps are derived with the Temporal API instead of moment-timezone, with the same `YYYY-MM-DD hh:mm:ss.SSS A` format.

## Contributing

Please refer to [CONTRIBUTING.md](https://github.com/ibi-group/isotropic-logger-pretty/blob/main/CONTRIBUTING.md) for contribution guidelines.

## Issues

If you encounter any issues, please file them at https://github.com/ibi-group/isotropic-logger-pretty/issues
