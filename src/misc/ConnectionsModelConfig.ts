/**
 * This stuff should probably be moved to one.models.
 */

import {isObject} from '@refinio/one.core/lib/util/type-checks-basic.js';
import type {ConnectionsModelConfiguration} from '@refinio/one.models/lib/models/ConnectionsModel.js';

export const DefaultConnectionsModelConfig: ConnectionsModelConfiguration = {
    commServerUrl: 'wss://comm10.dev.refinio.one',
    acceptIncomingConnections: true,
    acceptUnknownInstances: false,
    acceptUnknownPersons: false,
    allowPairing: true,
    allowDebugRequests: true,
    pairingTokenExpirationDuration: 2147483647,
    establishOutgoingConnections: true,
    noImport: false,
    noExport: false
};

export function checkConnectionsModelConfig(
    config: unknown
): Partial<ConnectionsModelConfiguration> {
    if (!isObject(config)) {
        throw new Error('Connections configuration needs to be an object.');
    }

    if (
        Object.hasOwn(config, 'commServerUrl') &&
        (typeof config.commServerUrl !== 'string' ||
            !/^wss?:\/\/\w+(\.\w+)*(:[0-9]+)?\/?(\/[.\w]*)*$/.test(config.commServerUrl))
    ) {
        throw new Error(
            '"commServerUrl" of connections configuration needs to be string and a wss? url.'
        );
    }

    for (const param of [
        'acceptIncomingConnections',
        'acceptUnknownInstances',
        'acceptUnknownPersons',
        'allowPairing',
        'allowDebugRequests',
        'establishOutgoingConnections'
    ]) {
        if (Object.hasOwn(config, param) && typeof config[param] !== 'boolean') {
            throw new Error(`"${param}" of connections configuration needs to be boolean.`);
        }
    }

    if (
        Object.hasOwn(config, 'pairingTokenExpirationDuration') !== undefined &&
        typeof config.pairingTokenExpirationDuration !== 'number'
    ) {
        throw new Error(
            '"pairingTokenExpirationDuration" of connections configuration needs to be a number'
        );
    }

    return config as ConnectionsModelConfiguration;
}
