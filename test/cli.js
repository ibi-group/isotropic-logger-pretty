import _chai from 'isotropic-dev-dependencies/lib/chai.js';
import _childProcess from 'node:child_process';
import _events from 'node:events';
import _fs from 'node:fs/promises';
import _os from 'node:os';
import _path from 'node:path';
import _process from 'node:process';
import _streamConsumers from 'node:stream/consumers';
import _test from 'node:test';
import _timers from 'node:timers/promises';

const _cliPath = _path.join(import.meta.dirname, '../lib/cli.js'),
    _createLog = records => records.map(record => `${JSON.stringify(record)}\n`).join(''),
    _logByFileName = {
        'one.log': _createLog([{
            level: 30,
            msg: 'one'
        }, {
            level: 40,
            msg: 'two'
        }]).trimEnd(),
        'two.log': _createLog([{
            level: 50,
            msg: 'three'
        }])
    },
    _spawn = ({
        args = [],
        env = {}
    } = {}) => _childProcess.spawn(_process.execPath, [
        _cliPath,
        ...args
    ], {
        env: {
            ..._process.env,
            FORCE_COLOR: void null,
            ...env
        }
    }),
    // Runs a program and pipes its output into the CLI, like a terminal does.
    _spawnPipe = async code => {
        const childProcess = _childProcess.spawn('sh', [
            '-c',
            '"$0" -e "$1" | "$0" "$2"',
            _process.execPath,
            code,
            _cliPath
        ], {
            detached: true
        });

        await _events.once(childProcess.stdout, 'data');
        childProcess.stdout.pause();

        return {
            childProcess,
            interrupt: () => {
                _process.kill(-childProcess.pid, 'SIGINT');
            }
        };
    },

    _run = async ({
        input = '',
        ...config
    }) => {
        const childProcess = _spawn(config);

        childProcess.stdin.end(input);

        {
            const [
                errorOutput,
                output,
                [
                    exitCode
                ]
            ] = await Promise.all([
                _streamConsumers.text(childProcess.stderr),
                _streamConsumers.text(childProcess.stdout),
                _events.once(childProcess, 'close')
            ]);

            return {
                errorOutput,
                exitCode,
                output
            };
        }
    };

_test.describe('isotropic-logger-pretty', () => {
    let directoryPath;

    _test.before(async () => {
        directoryPath = await _fs.mkdtemp(_path.join(_os.tmpdir(), 'isotropic-logger-pretty-'));
        await Promise.all(Object.keys(_logByFileName).map(fileName => _fs.writeFile(_path.join(directoryPath, fileName), _logByFileName[fileName])));
    });

    _test.after(async () => {
        await _fs.rm(directoryPath, {
            recursive: true
        });
    });

    _test.it('should print the records of the standard input without colors', async () => {
        _chai.expect(await _run({
            input: `${_createLog([{
                level: 30,
                msg: 'watering',
                plant: 'Größe €'
            }])}not JSON`
        })).to.deep.equal({
            errorOutput: '',
            exitCode: 0,
            output: 'INFO: watering {\n    plant: \'Größe €\'\n}\nnot JSON\n'
        });
    });

    _test.it('should use colors when the environment asks for them', async () => {
        _chai.expect((await _run({
            env: {
                FORCE_COLOR: '1'
            },
            input: _createLog([{
                level: 30,
                msg: 'watering'
            }])
        })).output).to.equal('\u{1b}[36mINFO\u{1b}[39m: \u{1b}[1mwatering\u{1b}[22m\n');
    });

    _test.it('should print files and the standard input in order', async () => {
        _chai.expect(await _run({
            args: [
                _path.join(directoryPath, 'one.log'),
                '-',
                _path.join(directoryPath, 'two.log')
            ],
            input: _createLog([{
                level: 20,
                msg: 'input'
            }])
        })).to.deep.equal({
            errorOutput: '',
            exitCode: 0,
            output: 'INFO: one\nWARN: two\nDEBUG: input\nERROR: three\n'
        });
    });

    _test.it('should leave out records below the level', async () => {
        for (const args of [[
            '--level',
            'warn'
        ], [
            '-l',
            '40'
        ]]) {
            _chai.expect((await _run({
                args: [
                    ...args,
                    _path.join(directoryPath, 'one.log'),
                    _path.join(directoryPath, 'two.log')
                ]
            })).output).to.equal('WARN: two\nERROR: three\n');
        }
    });

    _test.it('should continue after a file that does not exist', async () => {
        const {
            errorOutput,
            exitCode,
            output
        } = await _run({
            args: [
                _path.join(directoryPath, 'missing.log'),
                _path.join(directoryPath, 'two.log')
            ]
        });

        _chai.expect(errorOutput).to.match(/^isotropic-logger-pretty: ENOENT: .*missing\.log'\n$/v);
        _chai.expect(exitCode).to.equal(1);
        _chai.expect(output).to.equal('ERROR: three\n');
    });

    _test.it('should print the help text', async () => {
        const {
            errorOutput,
            exitCode,
            output
        } = await _run({
            args: [
                '--help'
            ]
        });

        _chai.expect(errorOutput).to.equal('');
        _chai.expect(exitCode).to.equal(0);
        _chai.expect(output).to.match(/^Usage: isotropic-logger-pretty /v);
    });

    _test.it('should reject wrong options', async () => {
        for (const {
            args,
            message
        } of [{
                args: [
                    '--level',
                    'loud'
                ],
                message: 'Unknown level "loud"'
            }, {
                args: [
                    '--loud'
                ],
                message: 'Unknown option \'--loud\''
            }]) {
            const {
                errorOutput,
                exitCode,
                output
            } = await _run({
                args: [
                    ...args,
                    _path.join(directoryPath, 'one.log')
                ]
            });

            _chai.expect(errorOutput.startsWith(`isotropic-logger-pretty: ${message}`), errorOutput).to.equal(true);
            _chai.expect(exitCode).to.equal(1);
            _chai.expect(output).to.equal('');
        }
    });

    _test.it('should exit when nothing reads the output any more', async () => {
        const childProcess = _spawn();

        childProcess.stdin.on('error', () => {
            // The other end is closed.
        });
        childProcess.stdin.write(_logByFileName['two.log']);
        await _events.once(childProcess.stdout, 'data');
        childProcess.stdout.destroy();
        childProcess.stdin.write(_logByFileName['two.log']);

        {
            const [
                errorOutput,
                [
                    exitCode
                ]
            ] = await Promise.all([
                _streamConsumers.text(childProcess.stderr),
                _events.once(childProcess, 'exit')
            ]);

            _chai.expect(errorOutput).to.equal('');
            _chai.expect(exitCode).to.equal(0);
        }
    });

    _test.it('should exit when the output can not be written', async () => {
        const fullDevice = await _fs.open('/dev/full', 'w');

        try {
            const childProcess = _childProcess.spawn(_process.execPath, [
                _cliPath
            ], {
                stdio: [
                    'pipe',
                    fullDevice.fd,
                    'pipe'
                ]
            });

            childProcess.stdin.write(_logByFileName['two.log']);

            {
                const [
                    errorOutput,
                    [
                        exitCode
                    ]
                ] = await Promise.all([
                    _streamConsumers.text(childProcess.stderr),
                    _events.once(childProcess, 'exit')
                ]);

                _chai.expect(errorOutput).to.match(/^isotropic-logger-pretty: ENOSPC: .*\n$/v);
                _chai.expect(exitCode).to.equal(1);
            }
        } finally {
            await fullDevice.close();
        }
    });

    _test.it('should not read faster than the output is read', async context => {
        const childProcess = _spawn(),
            recordCount = 100000;

        childProcess.stdin.end(_logByFileName['two.log'].repeat(recordCount));

        // The input would be finished by now if nothing limited it.
        await context.waitFor(() => {
            _chai.expect(childProcess.stdout.readableLength).to.be.above(0);
        });
        await _timers.setTimeout(987);
        _chai.expect(childProcess.stdin.writableFinished).to.equal(false);
        _chai.expect(await _streamConsumers.text(childProcess.stdout)).to.equal('ERROR: three\n'.repeat(recordCount));
    });

    _test.it('should print the last records of a program that is interrupted', async () => {
        const {
            childProcess,
            interrupt
        } = await _spawnPipe(`
            process.on('SIGINT', () => {
                setTimeout(() => {
                    console.log('last');
                    process.exit();
                }, 233);
            });
            console.log('first');
            setInterval(() => {}, 987);
        `);

        // npx passes the signal on, so it arrives twice.
        interrupt();
        await _timers.setTimeout(55);
        interrupt();
        _chai.expect(await _streamConsumers.text(childProcess.stdout)).to.equal('last\n');
    });

    _test.it('should exit when it is interrupted again', async () => {
        const {
            childProcess,
            interrupt
        } = await _spawnPipe(`
            process.on('SIGINT', () => {});
            process.stdout.on('error', () => {
                process.exit();
            });
            setInterval(() => {
                console.log('still here');
            }, 21);
        `);

        interrupt();
        await _timers.setTimeout(1597);
        _chai.expect(childProcess.exitCode).to.equal(null);
        interrupt();
        _chai.expect(await _streamConsumers.text(childProcess.stdout)).to.match(/^(?:still here\n)+$/v);
    });
});
