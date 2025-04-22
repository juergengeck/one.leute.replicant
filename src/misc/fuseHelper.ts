/**
 * @author Sebastian Sandru <sebastian@refinio.com>
 * @copyright REFINIO GmbH
 * @license SEE LICENSE IN LICENSE.md
 * @version 0.0.1
 */

import {
    FS_ERRORS,
    FS_INTERNAL_ERROR_CODE
} from '@refinio/one.models/lib/fileSystems/FileSystemErrors.js';

export function splitRoutePath(routePath: string): {
    prefix: string;
    rest: string;
} {
    // Assume a leading slash in this method
    const dirs = routePath.split('/');

    // calculate prefix
    let prefix = '';

    if (dirs.length > 1) {
        prefix = dirs[1];
    }

    // calculate rest
    let rest = '/';

    if (dirs.length > 2) {
        rest += dirs.slice(2).join('/');
    }

    return {
        prefix: prefix,
        rest: rest
    };
}

/**
 * Handles filesystem errors
 * @param err
 * @param logCalls
 */
export function handleError(
    err: Error & {code: keyof typeof FS_ERRORS; path?: string},
    logCalls: boolean = false
): number {
    if (
        (!Object.prototype.hasOwnProperty.call(err, 'message') ||
            !Object.prototype.hasOwnProperty.call(err, 'slice')) &&
        logCalls
    ) {
        console.log('Error parameter not an Error object: ', err.toString());
    }

    // noinspection SuspiciousTypeOfGuard - This will happen, because integers are thrown
    if (typeof err.message !== 'string') {
        console.log('UNKNOWN ERROR', err);
        return 0;
    }

    const code = err.message.slice(0, err.message.indexOf(':'));

    if (logCalls) {
        console.log('\x1b[31m[ERRO]:\x1b[0m', err.path, `| \x1b[31m${String(err)}`);
    }

    // if the error was filer specific
    if (FS_ERRORS[code] !== undefined) {
        // if the given error is an internal one, throw the error!
        if (FS_ERRORS[code].linuxErrCode === FS_INTERNAL_ERROR_CODE) {
            console.log(new Error().stack);
            console.error(err);
            return 0;
        } else {
            // if it's FS related one
            return FS_ERRORS[code].linuxErrCode;
        }
    }

    // one.core specific, classified as an internal error
    if (Object.prototype.hasOwnProperty.call(err, 'code')) {
        console.log(new Error().stack);
        console.error(err);
        return 0;
    }

    // un-documented error
    console.log(new Error().stack);
    console.error(err);
    // throw createError('FSE-UNK', {message: FS_ERRORS['FSE-UNK']});
    return 0;
}
