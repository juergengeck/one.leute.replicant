import {isObject} from '@refinio/one.core/lib/util/type-checks-basic.js';

export interface FilerConfig {
    readonly mountPoint: string;
    readonly pairingUrl: string;
    readonly iomMode: 'full' | 'light';
    readonly logCalls: boolean;
    readonly fuseOptions?: {
        allow_other?: boolean;
        allow_root?: boolean;
        default_permissions?: boolean;
        uid?: number;
        gid?: number;
        umask?: string;
    };
}

export const DefaultFilerConfig: FilerConfig = {
    mountPoint: 'mnt',
    pairingUrl: 'https://leute.dev.refinio.one/invites/invitePartner/?invited=true/',
    iomMode: 'light',
    logCalls: false,
    fuseOptions: {
        allow_other: true,
        allow_root: true,
        default_permissions: false,
        uid: 1000,
        gid: 1000,
        umask: "0022"
    }
};

export function checkFilerConfig(config: unknown): Partial<FilerConfig> {
    if (!isObject(config)) {
        throw new Error('Filer configuration needs to be an object.');
    }

    for (const param of ['mountPoint', 'pairingUrl', 'iomMode']) {
        if (Object.hasOwn(config, param) && typeof config[param] !== 'string') {
            throw new Error(`"${param}" of connections configuration needs to be a string.`);
        }
    }

    if (!['light', 'full'].includes(config.iomMode)) {
        throw new Error('"iomMode" of filer configuration needs to be "light" or "full"');
    }

    if (Object.hasOwn(config, 'logCalls') !== undefined && typeof config.logCalls !== 'boolean') {
        throw new Error('"logCalls" of filer configuration needs to be a boolean');
    }

    if (Object.hasOwn(config, 'fuseOptions') && !isObject(config.fuseOptions)) {
        throw new Error('"fuseOptions" of filer configuration needs to be an object');
    }

    return config as FilerConfig;
}
