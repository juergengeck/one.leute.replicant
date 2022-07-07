import {DocumentController} from './controllers/documentController';
import {AuthController} from './controllers/authController';
import {ChannelController} from './controllers/channelController';
import {HealthController} from './controllers/healthController';
import {createServer} from 'http';
import {createError} from './errors';
import type {ConnectionsModel} from 'one.models/lib/models';
import {createMessageBus} from '@refinio/one.core/lib/message-bus';
import {createRandomString} from '@refinio/one.core/lib/system/crypto-helpers';
import type {IncomingMessage, ServerResponse} from 'http';
export const MessageBus = createMessageBus('RestServer');

let server: http.Server | undefined = undefined;

function router(req: IncomingMessage, res: ServerResponse) {
    // todo authentication
    const middleware = (input: any) => input;

    if (req.method == 'POST' && req.url == '/api/v1/auth/login') {
    }
}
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

    const auth = new AuthController(await createRandomString(), restPassword);
    const doc = new DocumentController(hostName, mainUrl, documentMainUrl, oneDir);
    const channel = new ChannelController(doc);
    const health = new HealthController(connectionsModel, new Date());



    server = createServer(router);

    app.use(mainUrl, middleware, router);
    app.use(mainUrl + '/auth', auth.router);
    app.use(mainUrl + '/channels', channel.router);
    app.use(mainUrl + documentMainUrl, doc.router);
    app.use(mainUrl + '/health', health.router);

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
