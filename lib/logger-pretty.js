import _console from 'isotropic-console';
import _Error from 'isotropic-error';
import _make from 'isotropic-make';
import _process from 'node:process';
import _stream from 'node:stream';
import {
    StringDecoder as _StringDecoder
} from 'node:string_decoder';
import {
    styleText as _styleText
} from 'node:util';
import _valueToSource from 'isotropic-value-to-source';

export default _make('LoggerPretty', _stream.Writable, {
    _final (callbackFunction) {
        this._buffer += this._decoder.end();

        if (this._buffer) {
            this._printRecord(this._buffer);
            this._buffer = '';
        }

        callbackFunction();
    },
    _formatTimestamp (time) {
        let zonedDateTime;

        try {
            zonedDateTime = (
                typeof time === 'number' ?
                    Temporal.Instant.fromEpochMilliseconds(time) :
                    Temporal.Instant.from(time)
            ).toZonedDateTimeISO(Temporal.Now.timeZoneId());
        } catch {
            // Something else wrote this record, and it has its own format.
            return typeof time === 'string' ?
                time :
                JSON.stringify(time);
        }

        return `${this._padZero(zonedDateTime.year, 4)}-${this._padZero(zonedDateTime.month)}-${this._padZero(zonedDateTime.day)} ${this._padZero(zonedDateTime.hour % 12 || 12)}:${this._padZero(zonedDateTime.minute)}:${this._padZero(zonedDateTime.second)}.${this._padZero(zonedDateTime.millisecond, 3)} ${
            zonedDateTime.hour < 12 ?
                'AM' :
                'PM'
        }`;
    },
    _init ({
        color = true,
        level = 0
    } = {}) {
        const loggerPretty = Reflect.construct(_stream.Writable, [{
            decodeStrings: false
        }], this.constructor);

        loggerPretty._buffer = '';
        loggerPretty._color = color;
        loggerPretty._decoder = new _StringDecoder('utf8');
        loggerPretty._minimumLevel = this.constructor._getLevelValue(level);

        return loggerPretty;
    },
    _padZero (value, length = 2) {
        return `${value}`.padStart(length, '0');
    },
    _printRecord (line) {
        let content,
            record;

        try {
            record = JSON.parse(line);
        } catch {
            // The next condition handles this.
        }

        // A line doesn't have to come from the logger. Print anything that isn't a record as it is.
        if (!record || typeof record !== 'object' || Array.isArray(record)) {
            _console.log(line);

            return;
        }

        if (record.level < this._minimumLevel) {
            return;
        }

        const details = {},
            level = this.constructor._levelByValue[record.level],
            log = [];

        if (Object.hasOwn(record, 'time')) {
            log.push(`[${this._formatTimestamp(record.time)}]`);
        }

        if (Object.hasOwn(record, 'level')) {
            log.push(`${
                level ?
                    this._style(level.format, level.name) :
                    this._style('bold', `LVL ${record.level}`)
            }:`);
        }

        log.push(this._style(
            'bold',
            typeof record.msg === 'string' ?
                record.msg :
                ''
        ));

        Object.keys(record).forEach(key => {
            switch (key) {
                case 'error':
                    if (record.error) {
                        details.error = {
                            code: record.error.code,
                            details: record.error.details,
                            message: record.error.message,
                            name: record.error.name,
                            signal: record.error.signal
                        };

                        if (record.error.stack) {
                            if (Array.isArray(record.error.stack)) {
                                content = record.error.stack.join('\n');
                            } else if (typeof record.error.stack === 'string') {
                                content = record.error.stack;
                            } else {
                                content = _valueToSource(record.error.stack);
                            }
                        }
                    }

                    break;
                case 'hostname':
                case 'level':
                case 'msg':
                case 'name':
                case 'pid':
                case 'time':
                    break;
                default:
                    details[key] = record[key];
                    break;
            }
        });

        if (Object.keys(details).length) {
            log.push(_valueToSource(details));
        }

        _console.log(log.join(' '));

        if (content) {
            _console.log(content);
        }
    },
    _style (format, text) {
        return this._color ?
            _styleText(format, text, {
                // This includes environment variables like NO_COLOR and FORCE_COLOR.
                validateStream: this._color === 'auto'
            }) :
            text;
    },
    _write (chunk, encoding, callbackFunction) {
        const lines = `${this._buffer}${
                typeof chunk === 'string' ?
                    chunk :
                    this._decoder.write(chunk)
            }`.split('\n'),
            {
                stdout
            } = _process;

        this._buffer = lines.pop();

        lines.forEach(line => {
            if (line) {
                this._printRecord(line);
            }
        });

        // Don't read faster than something else reads the output.
        if (stdout.writableNeedDrain) {
            const settle = () => {
                stdout.removeListener('close', settle);
                stdout.removeListener('drain', settle);
                callbackFunction();
            };

            stdout.once('close', settle);
            stdout.once('drain', settle);
        } else {
            callbackFunction();
        }
    }
}, {
    _getLevelValue (level) {
        const levelName = `${level}`.toUpperCase(),
            value = Object.keys(this._levelByValue).find(value => this._levelByValue[value].name === levelName) ?? level;

        if (Number.isNaN(+value)) {
            throw _Error({
                details: {
                    level
                },
                message: `Unknown level "${level}"`
            });
        }

        return +value;
    },
    _levelByValue: {
        10: {
            format: 'white',
            name: 'TRACE'
        },
        20: {
            format: 'yellow',
            name: 'DEBUG'
        },
        30: {
            format: 'cyan',
            name: 'INFO'
        },
        40: {
            format: 'magenta',
            name: 'WARN'
        },
        50: {
            format: 'red',
            name: 'ERROR'
        },
        60: {
            format: 'inverse',
            name: 'FATAL'
        }
    }
});
