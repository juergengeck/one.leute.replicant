/**
 * @author
 * @copyright REFINIO GmbH
 * @license SEE LICENSE IN LICENSE.md
 */
import v8 from 'v8';
import {clearInterval} from 'timers';

import {program} from '@commander-js/extra-typings';

import '@refinio/one.core/lib/system/load-nodejs.js';

import {configureCommand} from './commands/configure.js';
import {deleteCommand} from './commands/delete.js';
import {initCommand} from './commands/init.js';
import {startCommand} from './commands/start.js';
import {writeDefaultConfigCommand} from './commands/write-default-config.js';

async function main(): Promise<void> {
    process.on('uncaughtException', (err, origin) => {
        console.log(`Uncaught ${err.name}, Origin: ${origin}`);
        console.error(err.message);
        console.error(err.stack);
    });

    const iHandle = setInterval(() => {
        const space = v8.getHeapSpaceStatistics();
        let output = 'V8 heap usage:';

        for (let i = 0; i < 8; ++i) {
            output += ` ${String(Math.floor(space[i].space_used_size / 1000000)).padStart(4, ' ')}`;
        }

        console.log(output);
    }, 5000);

    process.on('SIGINT', () => {
        clearInterval(iHandle);
    });

    await program
        // .configureOutput({
        //     writeOut: str => console.log(`${str}`),
        //     writeErr: () => {
        //         // ...
        //     },
        //     outputError: () => {
        //         // ...
        //     }
        // })
        .name('one.replicant')
        .version('0.0.0', '-v, --version', 'Display the version')
        .description('Command Line Interface for ONE based applications')
        .addCommand(configureCommand)
        .addCommand(deleteCommand)
        .addCommand(initCommand)
        .addCommand(startCommand, {isDefault: true})
        .addCommand(writeDefaultConfigCommand)
        .parseAsync();
}

main().catch(err => {
    console.log('Caught error in main: ');
    console.log(err);
    process.exit(1);
});
