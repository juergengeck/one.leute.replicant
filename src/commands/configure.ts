import {Command} from '@commander-js/extra-typings';

import {COLOR} from '@refinio/one.core/lib/logger.js';

import {FuseFrontend} from '../filer/FuseFrontend.js';

export const configureCommand = new Command('configure');

configureCommand
    .description('Configure FUSE3 (may need root/admin privileges)')
    .action(async () => {
        try {
            if (await FuseFrontend.isFuseNativeConfigured()) {
                console.log('FUSE3 already configured.');
                return;
            }

            await FuseFrontend.configureFuseNative();

            console.log('FUSE3 configured.');
        } catch (err) {
            // eslint-disable-next-line @typescript-eslint/restrict-template-expressions
            console.log(`${COLOR.FG_RED}${err}${COLOR.OFF}`);
            process.exit(1);
        }
    });
