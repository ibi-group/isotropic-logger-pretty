#!/usr/bin/env node

import _fs from 'node:fs';
import _LoggerPretty from './logger-pretty.js';
import _process from 'node:process';
import _stream from 'node:stream/promises';
import _util from 'node:util';

const _getInput = fileName => {
        if (fileName !== '-') {
            return _fs.createReadStream(fileName);
        }

        if (_fs.fstatSync(_process.stdin.fd).isFIFO()) {
            let interruptTime = null;

            // Ctrl+C also interrupts the program that writes the log. Wait for its last records, unless the user tries again.
            _process.on('SIGINT', () => {
                const time = performance.now();

                interruptTime ??= time;

                // npx passes the signal on, so it arrives twice for one Ctrl+C.
                if (time - interruptTime > 987) {
                    _process.exit(130);
                }
            });
        }

        return _process.stdin;
    },
    _helpText = `Usage: isotropic-logger-pretty [options] [file ...]

Prints the JSON records of isotropic-logger for humans.
Without a file, or when the file is "-", it reads the standard input.

Options:
  -h, --help           Print this text
  -l, --level <level>  Leave out records below this level: trace, debug, info,
                       warn, error, fatal, or a number
`,
    _printError = ({
        message
    }) => {
        _process.stderr.write(`isotropic-logger-pretty: ${message}\n`);
        _process.exitCode = 1;
    };

_process.stdout.on('error', error => {
    // EPIPE means that the program that reads the output, such as head, has enough.
    if (error.code !== 'EPIPE') {
        _printError(error);
    }

    // The input may never end, so don't wait for it.
    _process.exit();
});

try {
    const {
        positionals: fileNames,
        values: {
            help,
            level
        }
    } = _util.parseArgs({
        allowPositionals: true,
        options: {
            help: {
                short: 'h',
                type: 'boolean'
            },
            level: {
                default: '0',
                short: 'l',
                type: 'string'
            }
        }
    });

    if (help) {
        _process.stdout.write(_helpText);
    } else {
        const minimumLevel = _LoggerPretty._getLevelValue(level);

        if (!fileNames.length) {
            fileNames.push('-');
        }

        for (const fileName of fileNames) {
            try {
                await _stream.pipeline(_getInput(fileName), _LoggerPretty({
                    color: 'auto',
                    level: minimumLevel
                }));
            } catch (error) {
                _printError(error);
            }
        }
    }
} catch (error) {
    _printError(error);
}
