import {isObject} from '@refinio/one.core/lib/util/type-checks-basic.js';

export interface RestServiceConfig {
    apiUrlPrefix: string;
    restPort: number;
    hostName: string;
    restPassword: string;
}

export const DefaultRestServiceConfig: RestServiceConfig = {
    apiUrlPrefix: '/api/v1',
    restPort: 9008,
    hostName: 'replicant.leute.dev.refinio.one',
    restPassword: ''
};

export function checkRestServiceConfig(config: unknown): Partial<RestServiceConfig> {
    if (!isObject(config)) {
        throw new Error('RestService configuration needs to be an object.');
    }

    for (const param of ['apiUrlPrefix', 'hostName', 'restPassword']) {
        if (Object.hasOwn(config, param) && typeof config[param] !== 'string') {
            throw new Error(`"${param}" of connections configuration needs to be a string.`);
        }
    }

    if (
        Object.hasOwn(config, 'restPort') !== undefined &&
        typeof config.restPort !== 'number'
    ) {
        throw new Error(
            '"restPort" of connections configuration needs to be a number'
        );
    }

    return config as RestServiceConfig;
}
