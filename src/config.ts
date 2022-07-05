import {readFile, writeFile} from 'fs/promises';
import {existsSync} from 'fs';

type Config = {
    commServerUrl: string;
    secretIdentityFile: string;
    generateIdentityIfNotExist: boolean;
    enableLogging: boolean;
    logTypes: ('error' | 'alert' | 'log' | 'debug')[];
    restPort: number;
    hostName: string;
    restPassword: string;
    oneDir: string;
};

/**
 * Check that the passed object conforms to the config type.
 *
 * @param arg
 */
export function isConfig(arg: any): arg is Config {
    const validLogTypes = ['error', 'alert', 'log', 'debug'];

    return (
        arg != null &&
        typeof arg.commServerUrl === 'string' &&
        typeof arg.secretIdentityFile === 'string' &&
        typeof arg.generateIdentityIfNotExist === 'boolean' &&
        typeof arg.enableLogging === 'boolean' &&
        typeof arg.restPort === 'number' &&
        typeof arg.hostName === 'string' &&
        typeof arg.restPassword === 'string' &&
        typeof arg.oneDir === 'string' &&
        Array.isArray(arg.logTypes) &&
        arg.logTypes.filter((arg: any) => !validLogTypes.includes(arg)).length === 0
    );
}

/**
 * Creates a file with default config settings.
 *
 * @param fileName
 */
export async function generateDefaultConfigFile(fileName: string): Promise<Config> {
    const defaultConfig: Config = {
        commServerUrl: 'wss://comm9.dev.refinio.one',
        secretIdentityFile: 'clinic_secret.id.json',
        generateIdentityIfNotExist: true,
        enableLogging: true,
        logTypes: ['error', 'alert', 'log'],
        restPort: 9006,
        hostName: 'replicant.smiler.dev.refinio.one',
        restPassword: 'kGL3HfVtQZQtFFINrZMd91',
        oneDir: 'OneDB'
    };

    await writeFile(fileName, JSON.stringify(defaultConfig, null, 4), {encoding: 'utf8'});

    return defaultConfig;
}

/**
 * Loads a config file and creates a default one if none exists.
 *
 * @param fileName
 */
export async function loadOrCreateDefaultConfig(fileName: string): Promise<Config> {
    if (!existsSync(fileName)) {
        return generateDefaultConfigFile(fileName);
    }

    return loadConfig(fileName);
}

/**
 * Load a config file.
 *
 * @param fileName
 */
export async function loadConfig(fileName: string): Promise<Config> {
    const config = JSON.parse(await readFile(fileName, {encoding: 'utf8'}));

    if (!isConfig(config)) {
        throw new Error('Format of config file is wrong.');
    }

    return config;
}
