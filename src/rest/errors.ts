/**
 * A module for centralized Error object creation. This allows reporting of errors to an error
 * tracking service as well as easy maintenance of error messages (e.g. for translations)
 * usually operated by the owner of the application.
 * @private
 * @module
 */

import {stringifyWithCircles} from '@refinio/one.core/lib/util/sorted-stringify.js';
import {isObject, isString} from '@refinio/one.core/lib/util/type-checks-basic.js';

const ERRORS = {
    ERROR_ERROR:
        'THE ERROR MESSAGE ITSELF HAS A PROBLEM:\n\n' +
        'The createError() 2nd parameter has an object property "name" that would\n' +
        'set the Error object\'s "name" property. However, it does not seem to be a\n' +
        'valid name for an Error (it should be a CamelCaseError string that ends' +
        'with "Error").\n\n' +
        'The 2nd createError parameter object: $additionalProps\n\n' +
        'Actual error message below:\n\n' +
        '$msg`;\n',

    'AC-L1': 'Authentication failed.',
    'AC-V1': 'No authorization header given.',
    'AC-V2': 'Invalid token.',
    'AC-V3': 'Token verification failed.',

    'CU-R1': 'ChannelUtils was not initialized call init.',
    'CU-R2':
        'The requested channelId was not found or no channels from the specific ' +
        'time frame were found. \n channelId: $channelId \n since: $since',
    'CU-R3': 'Internal Error: Channel disappeared in the future, should be impossible!',
    'CU-R4': 'No Channel was found matching: \n channelId: $channelId \n since: $since',
    'CU-T1': 'Tried to transform none existing document: $document.',

    'CC-E1': 'Internal Server Error.',

    'DC-E1': 'The ONE instance got shut down. The system may not be fully available.',
    'DC-E2': 'The request missed required information.',
    'DC-E3': 'The requested document was not found.',
    'DC-E4': 'The request is invalid.',
    'DC-E5': 'Internal Server Error.',

    'HC-E1': 'An Error occurred in ONE. The system may not be fully available.',

    'OC-S1': 'Tried to set an OTP to used for non existing personIdHash: $personIdHash',
    'OC-S2': 'Patient $personIdHash tried to reuse an OTP',

    'RS-SO1': 'REST service was not started.'
} as const;

/**
 * @private
 * @typedef {string[]} ERROR_CODES
 */
export type ERROR_CODES = keyof typeof ERRORS;

/**
 * Creates the final error message from the error message template string and the parameters of
 * `createError`.
 *
 * The function takes the error message text string and looks for variables - i.e. words
 * starting with $. Those words are replaced with values on properties with the name of the word
 * after the $ character, if an "additionalProperties" parameter was given, and if such a
 * property exists (it should!).
 *
 * If a property cannot be found for a given variable in the template string the variable itself
 * is used, meaning no replacement takes place and the omission of the expected data is silently
 * ignored.
 * @private
 * @param {string} msg
 * @param {Readonly<Record<string, any>>} additionalProps
 * @returns {string}
 */
function txtReplace(msg: string, additionalProps: Readonly<Record<string, any>>): string {
    return msg.replace(/\$([A-Za-z_0-9]+)/g, (_$item, item) =>
        isObject(additionalProps[item])
            ? stringifyWithCircles(additionalProps[item])
            : additionalProps[item] === undefined
            ? 'undefined'
            : additionalProps[item]
    );
}

/**
 * All properties of the given error object are copied to the new Error object. There is special
 * treatment for a `stack` property, which is inserted in front of the new stack trace (string)
 * separated by a newline, and if there is a property `message` it is _appended_ at the end of
 * the `message` property of the new Error object, separated by a newline as well.
 *
 * The optional 2nd parameter object can be used to set the `name` property of the Error object.
 * We use this for "FileNotFoundError" errors. Since we do not subclass Error but use the `name`
 * property as an "instanceof" check this is a convenient method for setting the name.
 *
 * We only create `Error` objects. Different "class" types of errors can be differentiated by
 * the `name` property alone.
 * @static
 * @param {string} code - A code used to look up a message string template, or a default message
 * if the code is an empty string. If no entry is found in the map of error messages for this
 * string as key then the string itself is used as error message. This way `createError("error
 * message")` can be used just like one would use `new Error("error message")`, which still
 * allows the benefit of the centralized error collection and reporting.
 * @param {(object|null)} [additionalProps] - An object whose _own(!)_ properties are copied onto
 * the new Error object. If the template string contains variables (names that start with a "$")
 * this object's properties are used to replace them. The property must be the exact same name
 * as the variable (minus the variable's leading "$"). If the property points to an object it is
 * stringified before it is placed in the message string.
 * @returns {Error}
 */
export function createError(
    code: ERROR_CODES | string,
    additionalProps?: Readonly<Record<string, any>> | null
): Error & {code: ERROR_CODES} {
    const err = new Error() as Error & {code: ERROR_CODES};
    const txt = ERRORS[code as ERROR_CODES] || code;

    if (Object.prototype.hasOwnProperty.call(ERRORS, code)) {
        err.code = code as ERROR_CODES;
    }

    if (isObject(additionalProps)) {
        if (isString(additionalProps.stack)) {
            Object.assign(err, additionalProps, {
                stack: `Original stack: ${additionalProps.stack}\nNew stack: ${err.stack}`
            });
        } else {
            Object.assign(err, additionalProps);
        }

        if (txt === code && isString(additionalProps.message)) {
            err.message = `${code}: ${additionalProps.message}`;
        } else {
            err.message = `${code}: ${txtReplace(txt, additionalProps)}`;

            if (isString(additionalProps.message)) {
                err.message += '\nOriginal message: ' + additionalProps.message;
            }
        }

        // The "name" property of Error objects should follow basic rules. This check is just
        // some basic insurance against accidental (mis-)use of this property, to catch when
        // somebody didn't mean to set an error's name.
        if (
            additionalProps.name !== undefined &&
            (!isString(additionalProps.name) || !additionalProps.name.endsWith('Error'))
        ) {
            err.message = txtReplace(ERRORS.ERROR_ERROR, {additionalProps, msg: err.message});
        }
    } else {
        err.message = `${code}: ${txt}`;
    }

    // TODO Add the tracking service option

    return err;
}
