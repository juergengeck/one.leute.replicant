import express from 'express';
import {DocumentController} from './controllers/documentController';
import {AuthController} from './controllers/authController';
import {ChannelController} from './controllers/channelController';
import {HealthController} from './controllers/healthController';
import type * as http from 'http';
import {join} from 'path';
import {createError} from './errors';
import type {ConnectionsModel} from 'one.models/lib/models';
import {createMessageBus} from '@refinio/one.core/lib/message-bus';
import {createRandomString} from '@refinio/one.core/lib/system/crypto-helpers';
export const MessageBus = createMessageBus('RestServer');

const router: any = {};

let server: http.Server | undefined = undefined;

/**
 * @description Starts the REST server
 * @returns {void}
 */
export async function startRestService(
    connectionsModel: ConnectionsModel,
    restPort: number,
    hostName: string,
    restPassword: string,
    oneDir: string
): Promise<void> {
    const mainUrl = '/api/v1';
    const documentMainUrl = '/document';
    const app = express();

    const auth = new AuthController(app, await createRandomString(), restPassword);
    const doc = new DocumentController(app, hostName, mainUrl, documentMainUrl, oneDir);
    const channel = new ChannelController(app, doc);
    const health = new HealthController(app, connectionsModel, new Date());

    /*const middlewareOld = await osprey.loadFile(join(process.cwd(), 'assets', 'api.raml'), {
        security: {
            basic_auth: function () {
                return {handler: () => auth.requestHandler};
            }
        }
    });*/

    const middleware = auth.requestHandler;

    // app.use(mainUrl, middleware, router);
    app.use(mainUrl + '/auth', auth.router);
    app.use(mainUrl + '/channels', channel.router);
    app.use(mainUrl + documentMainUrl, doc.router);
    app.use(mainUrl + '/health', health.router);

    // add the api documentation
    app.use(mainUrl + '/docs', express.static(join(process.cwd(), 'assets', 'api.html')));

    // start listening on the port
    server = app.listen(restPort, function () {
        MessageBus.send('log', `Rest server listening on port ${restPort}`);
    });
}

/**
 * @description Ends the REST server
 * @returns {Promise<void>}
 */
export async function stopRestService(): Promise<void> {
    if (server === undefined) {
        throw createError('RS-SO1');
    }

    // close will only call the error event if the server wasn't open when closed
    // which is checked by the above if.
    // If server close doesn't finish this means to some connections weren't closed.
    await server.close();
}
