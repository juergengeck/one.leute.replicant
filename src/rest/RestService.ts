import type * as http from 'http';
import express from 'express';

import {createRandomString} from '@refinio/one.core/lib/system/crypto-helpers.js';
import {COLOR} from '@refinio/one.core/lib/logger.js';
import type ConnectionsModel from '@refinio/one.models/lib/models/ConnectionsModel.js';

import {DocumentController} from './controllers/documentController.js';
import {AuthController} from './controllers/authController.js';
import {ChannelController} from './controllers/channelController.js';
import {HealthController} from './controllers/healthController.js';
import type {RestServiceConfig} from './RestServiceConfig.js';
import {fillMissingWithDefaults} from '../misc/configHelper.js';
import {DefaultRestServiceConfig} from './RestServiceConfig.js';
import type { ChannelManager } from '@refinio/one.models/lib/models/index.js';

export default class RestService {
    private readonly config: RestServiceConfig;
    private readonly connectionsModel: ConnectionsModel;
    private readonly channelManager: ChannelManager;
    private server: http.Server | undefined = undefined;

    constructor(connectionsModel: ConnectionsModel, channelManager: ChannelManager, config: Partial<RestServiceConfig>) {
        this.config = fillMissingWithDefaults(config, DefaultRestServiceConfig);
        this.connectionsModel = connectionsModel;
        this.channelManager = channelManager;
    }

    /**
     * Starts the REST server
     */
    async init(oneDir: string): Promise<void> {
        if (this.config.restPassword === '') {
            console.log(
                `${COLOR.FG_YELLOW}[warn]: Skipping rest service start, because no rest api password was specified.${COLOR.OFF}`
            );
            return;
        }

        const app = express();
        app.use(express.json());

        new AuthController(
            app,
            await createRandomString(),
            this.config.restPassword,
            this.config.apiUrlPrefix
        );
        const doc = new DocumentController(
            app,
            this.config.hostName,
            this.config.apiUrlPrefix,
            '/document',
            oneDir
        );
        new ChannelController(app, doc, this.channelManager, this.config.apiUrlPrefix);
        new HealthController(app, this.connectionsModel, new Date(), this.config.apiUrlPrefix);

        // start listening on the port
        this.server = app.listen(this.config.restPort, () => {
            console.log(
                `${COLOR.FG_GREEN}[info]: Started rest service at port ${this.config.restPort}${COLOR.OFF}`
            );
        });
    }

    /**
     * @description Ends the REST server
     * @returns {Promise<void>}
     */
    async shutdown(): Promise<void> {
        if (this.server !== undefined) {
            // close will only call the error event if the server wasn't open when closed
            // which is checked by the above if.
            // If server close doesn't finish this means to some connections weren't closed.
            this.server.close();
        }
    }
}
