import express from 'express';
import {DocumentController} from './controllers/documentController';
import {AuthController} from './controllers/authController';
import {ChannelController} from './controllers/channelController';
import {HealthController} from './controllers/healthController';
import type * as http from 'http';
import type {ConnectionsModel} from '@refinio/one.models/lib/models';
import {createRandomString} from '@refinio/one.core/lib/system/crypto-helpers';
import type {RestServiceConfig} from './RestServiceConfig';
import {fillMissingWithDefaults} from '../misc/configHelper';
import {DefaultRestServiceConfig} from './RestServiceConfig';
import {COLOR} from '@refinio/one.core/lib/logger';

export default class RestService {
    private readonly config: RestServiceConfig;
    private readonly connectionsModel: ConnectionsModel;
    private server: http.Server | undefined = undefined;

    constructor(connectionsModel: ConnectionsModel, config: Partial<RestServiceConfig>) {
        this.config = fillMissingWithDefaults(config, DefaultRestServiceConfig);
        this.connectionsModel = connectionsModel;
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
        new ChannelController(app, doc, this.config.apiUrlPrefix);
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
        if (this.server === undefined) {
            return;
        }

        // close will only call the error event if the server wasn't open when closed
        // which is checked by the above if.
        // If server close doesn't finish this means to some connections weren't closed.
        await this.server.close();
    }
}
