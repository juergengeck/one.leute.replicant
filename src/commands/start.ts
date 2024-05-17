import {Command} from '@commander-js/extra-typings';

import {COLOR, startLogger} from '@refinio/one.core/lib/logger.js';
import {DefaultConfigLocation} from '../misc/commandsHelper.js';
import {assignConfigOption, readJsonFileOrEmpty} from '../misc/configHelper.js';
import {DefaultFilerConfig} from '../filer/FilerConfig.js';
import Replicant from '../Replicant.js';
import {checkReplicantConfig, DefaultReplicantConfig} from '../ReplicantConfig.js';
import {DefaultRestServiceConfig} from '../rest/RestServiceConfig.js';
import v8 from "v8";
import {clearInterval} from "timers";

export const startCommand = new Command('start');

/**
 * Enable the logger with the specified types.
 *
 * @param logTypes
 */
function enableLogger(
    logTypes: Array<'error' | 'alert' | 'log' | 'debug'> = ['error', 'alert', 'log']
): void {
    // Start the logger
    startLogger({
        includeInstanceName: false,
        includeTimestamp: true,
        types: logTypes
    });
}

startCommand
    .description('Start one.filer service')
    .requiredOption('-s, --secret <string>', 'ONE instance password')
    .option(
        '-c, --config <string>',
        `The path to the configuration file. Defaults to "${DefaultConfigLocation}".`
    )
    .option(
        '-d, --directory <string>',
        'Path to desired location of the ONE data folder. Defaults to' +
            ` "${DefaultReplicantConfig.directory}" if not found in config.`
    )
    .option('-l, --log', 'Enable logging')
    .option('--log-debug', 'Enable logging with debug messages')
    .option(
        '--commServerUrl <URL>',
        'URL to a communication server. Defaults to' +
            ` "${DefaultReplicantConfig.commServerUrl}" if not found in config.`
    )
    .option(
        '--pairing-url <URL>',
        'URL to a one.leute instance for invites. Defaults to' +
            ` "${DefaultFilerConfig.pairingUrl}" if not found in config.`
    )
    .option(
        '--pairing-iom-mode <string>',
        'The mode of the iom: "full" or "light". Defaults to' +
            ` "${DefaultFilerConfig.iomMode}" if not found in config.`
    )
    .option(
        '--filer <boolean>',
        'Enable filer directory. Defaults to' +
            // eslint-disable-next-line @typescript-eslint/restrict-template-expressions
            ` "${DefaultReplicantConfig.useFiler}" if not found in config.`
    )
    .option(
        '--filer-log-calls <boolean>',
        'Enable logging of all filer calls. Defaults to' +
            // eslint-disable-next-line @typescript-eslint/restrict-template-expressions
            ` "${DefaultFilerConfig.logCalls}" if not found in config.`
    )
    .option(
        '--filer-mount-point <string>',
        'The filer mount point path. Defaults to' +
            ` "${DefaultFilerConfig.mountPoint}" if not found in config.`
    )
    .option(
        '--rest <boolean>',
        'Enable REST service. Defaults to' +
            // eslint-disable-next-line @typescript-eslint/restrict-template-expressions
            ` "${DefaultReplicantConfig.useRestService}" if not found in config.`
    )
    .option(
        '--rest-password <string>',
        'The password for authentication at rest service. Defaults to' +
            ` "${DefaultRestServiceConfig.restPassword}" if not found in config.`
    )
    .option(
        '--rest-port <number>',
        'The port on which the service will listen. Defaults to' +
            ` "${DefaultRestServiceConfig.restPort}" if not found in config.`
    )
    .option(
        '--rest-host <string>',
        'The hostname used for the rest service. Defaults to' +
            ` "${DefaultRestServiceConfig.hostName}" if not found in config.`
    )
    .option(
        '--rest-prefix <string>',
        'The prefix used for the rest api. Defaults to' +
            ` "${DefaultRestServiceConfig.apiUrlPrefix}" if not found in config.`
    )
    .action(async options => {
        try {
            if (options.logDebug) {
                enableLogger(['error', 'alert', 'log', 'debug']);
            } else if (options.log) {
                enableLogger(['error', 'alert', 'log']);
            }

            const config = await readJsonFileOrEmpty(options.config || 'config.json');
            const replicantConfig = checkReplicantConfig(config);

            assignConfigOption(replicantConfig, 'commServerUrl', options.commServerUrl);
            assignConfigOption(
                replicantConfig,
                'connectionsConfig.commServerUrl',
                options.commServerUrl
            );
            assignConfigOption(replicantConfig, 'useFiler', options.filer);
            assignConfigOption(replicantConfig, 'filerConfig.pairingUrl', options.pairingUrl);
            assignConfigOption(replicantConfig, 'filerConfig.iomMode', options.pairingIomMode);
            assignConfigOption(replicantConfig, 'filerConfig.logCalls', options.filerLogCalls);
            assignConfigOption(replicantConfig, 'filerConfig.mountPoint', options.filerMountPoint);
            assignConfigOption(replicantConfig, 'useRestService', options.rest);
            assignConfigOption(replicantConfig, 'restServiceConfig.restPort', options.restPort);
            assignConfigOption(replicantConfig, 'restServiceConfig.hostName', options.restHost);
            assignConfigOption(replicantConfig, 'directory', options.directory);
            assignConfigOption(
                replicantConfig,
                'restServiceConfig.apiUrlPrefix',
                options.restPrefix
            );
            assignConfigOption(
                replicantConfig,
                'restServiceConfig.restPassword',
                options.restPassword
            );

            // If no credentials exist create them
            const replicant = new Replicant(replicantConfig);
            await replicant.start(options.secret);

            console.log(`${COLOR.FG_GREEN}[info]: Replicant started${COLOR.OFF}`);

            const iHandle = setInterval(() => {
                const space = v8.getHeapSpaceStatistics();
                let output = 'V8 heap usage:';

                for (let i = 0; i < 8; ++i) {
                    output += ` ${String(Math.floor(space[i].space_used_size / 1000000)).padStart(4, ' ')}`;
                }

                console.log(output);
            }, 5000);

            process.on('SIGINT', async () => {
                try {
                    clearInterval(iHandle);
                    await replicant.stop();
                    process.exit(0);
                } catch (err) {
                    // eslint-disable-next-line @typescript-eslint/restrict-template-expressions
                    console.log(`${COLOR.FG_RED}${err}${COLOR.OFF}`);
                    process.exit(1);
                }
            });
        } catch (err) {
            // eslint-disable-next-line @typescript-eslint/restrict-template-expressions
            console.log(`${COLOR.FG_RED}${err}${COLOR.OFF}`);
            process.exit(1);
        }
    });
