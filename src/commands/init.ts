import {Command} from '@commander-js/extra-typings';

import {COLOR} from '@refinio/one.core/lib/logger.js';
import {generateNewIdentity} from '@refinio/one.models/lib/misc/IdentityExchange.js';
import type {IdentityWithSecrets} from '@refinio/one.models/lib/misc/IdentityExchange.js';
import {
    readIdentityWithSecretsFile,
    readOrCreateIdentityWithSecretsFile
} from '@refinio/one.models/lib/misc/IdentityExchange-fs.js';

import Replicant from '../Replicant.js';
import {DefaultConfigLocation} from '../misc/commandsHelper.js';
import {checkReplicantConfig, DefaultReplicantConfig} from '../ReplicantConfig.js';
import {
    fillMissingWithDefaults,
    readJsonFileOrEmpty
} from '../misc/configHelper.js';

export const initCommand = new Command('init');

initCommand
    .description('Create a new replicant instance - optionally with pre-generated identity.')
    .requiredOption('-s, --secret <string>', 'ONE instance password')
    .option(
        '-c, --config <string>',
        'The configuration file is used to lookup the storage directory if not specified with' +
            ` -d. Defaults to ${DefaultConfigLocation}"`
    )
    .option(
        '-d, --directory <string>',
        'Path to desired location of the ONE data folder.' +
            ` Defaults to "${DefaultReplicantConfig.directory}" if not found in config.`
    )
    .option(
        '-i, --identityFile <string>',
        'Use this identity file with secrets to initialize the instance'
    )
    .option(
        '-I, --identityFileCreate <string>',
        'Use this identity file with secrets to initialize the instance. Creates new ones if none exist'
    )
    .option(
        '-u, --url <string>',
        'When creating a new identity use this url. If reading an identity file overwrite the' +
            ' url with this one. Defaults to the commServerUrl of the config file or to the default' +
            ` value "${DefaultReplicantConfig.commServerUrl}" if the config file has no such value.`
    )
    .option('--nourl <string>', 'When creating a new identity omit url.')
    .option(
        '-p, --personEmail <string>',
        'When creating a new identity use this person email. If reading an identity file' +
            ' overwrite the person email with this one.'
    )
    .option(
        '-n, --instanceName <string>',
        'When creating a new identity use this instance name. If reading an identity file' +
            ' overwrite the instance name with this one.'
    )
    .option('--nofail-exists', 'When the instance already exists, exit without an error.')
    .action(async options => {
        try {
            const replicantConfig = fillMissingWithDefaults(
                checkReplicantConfig(await readJsonFileOrEmpty(options.config || 'config.json')),
                DefaultReplicantConfig
            );

            const storageDirectory = replicantConfig.directory;
            const url = options.nourl ? undefined : options.url || replicantConfig.commServerUrl;

            if (await Replicant.instanceExists(storageDirectory)) {
                if (options.nofailExists) {
                    console.log(
                        `${COLOR.FG_YELLOW}Replicant instance already exists - skipping initialization.${COLOR.OFF}`
                    );
                    process.exit(0);
                } else {
                    console.log(
                        `${COLOR.FG_RED}Replicant instance already exists. Delete it before you initialize a new one.${COLOR.OFF}`
                    );
                    process.exit(1);
                }
            }

            let identityFile: IdentityWithSecrets;

            if (options.identityFile) {
                if (options.identityFileCreate) {
                    console.log(
                        `${COLOR.FG_RED}--identityFile and --createIdentityFile are mutually exclusive${COLOR.OFF}`
                    );
                    process.exit(1);
                }

                console.log(`Using identity file ${options.identityFile}`);
                identityFile = await readIdentityWithSecretsFile(options.identityFile);

                if (options.personEmail !== undefined) {
                    identityFile.personEmail = options.personEmail;
                    console.log(
                        `${COLOR.FG_YELLOW}Overwriting person email of identity file with ${options.personEmail}${COLOR.OFF}`
                    );
                }

                if (options.instanceName !== undefined) {
                    identityFile.instanceName = options.instanceName;
                    console.log(
                        `${COLOR.FG_YELLOW}Overwriting person email of identity file with ${options.instanceName}${COLOR.OFF}`
                    );
                }
            } else if (options.identityFileCreate) {
                console.log(
                    `Creating new identity file "${options.identityFileCreate}" if it does not exist`
                );

                identityFile = await readOrCreateIdentityWithSecretsFile(
                    options.identityFileCreate,
                    // @ts-ignore - I forgot to make this parameter optional in one.models, but it works if it is undefined
                    // We need to change this in one.models in a future version, but I don't have time right now.
                    url,
                    options.personEmail,
                    options.instanceName
                );
            } else {
                const newIdentity = await generateNewIdentity(
                    url,
                    options.personEmail,
                    options.instanceName
                );

                identityFile = newIdentity.secret;
            }

            // If no credentials exist create them
            await Replicant.createReplicantInstance(identityFile, options.secret, storageDirectory);

            console.log(`${COLOR.FG_GREEN}[info]: Replicant instance created${COLOR.OFF}`);
        } catch (err) {
            // eslint-disable-next-line @typescript-eslint/restrict-template-expressions
            console.log(`${COLOR.FG_RED}${err}${COLOR.OFF}`);
            process.exit(1);
        }
    });
