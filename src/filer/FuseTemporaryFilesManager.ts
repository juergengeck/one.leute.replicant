/**
 * @author Sebastian Sandru <sebastian@refinio.com>
 * @copyright REFINIO GmbH
 * @license SEE LICENSE IN LICENSE.md
 * @version 0.0.1
 */

import {createError} from '@refinio/one.core/lib/errors.js';
import * as path from 'path';
import type {Stats} from 'fs';
import * as fs from 'fs';
import {stat, rename, unlink} from 'fs/promises';
import {getInstanceIdHash} from '@refinio/one.core/lib/instance.js';
import {createHash} from 'crypto';
import type {IFileSystem} from '@refinio/one.models/lib/fileSystems/IFileSystem.js';
import {FS_ERRORS} from '@refinio/one.models/lib/fileSystems/FileSystemErrors.js';
import type {SHA256Hash} from '@refinio/one.core/lib/util/type-checks.js';
import type {BLOB} from '@refinio/one.core/lib/recipes.js';
import type {FileCreationStatus} from '@refinio/one.core/lib/storage-base-common.js';
import {createTempFileName, CREATION_STATUS} from '@refinio/one.core/lib/storage-base-common.js';

type FileName = string;

/**
 * File system proxy that adds additional functionalities to be used in {@link FuseApiToIFileSystemAdapter}
 */
export default class FuseTemporaryFilesManager {
    private readonly oneStoragePath: string;

    /**
     * Operating System name
     */
    private readonly platform = process.platform;

    private readonly vfs: IFileSystem;

    /**
     * Maps the final file name to the temporary file name and his file descriptor
     * @private
     */
    private fileToTemporaryFileMap: Map<
        FileName,
        {temporaryFilePath: string; temporaryFileDescriptor: number}
    > = new Map<FileName, {temporaryFilePath: string; temporaryFileDescriptor: number}>();

    constructor(storageName: string = 'data', vfs: IFileSystem) {
        this.oneStoragePath = path.join(storageName);
        this.vfs = vfs;
    }

    /**
     * Retrieves the path for the specific one folder
     * @param storage
     * @param folder
     */
    private static getOnePath(storage: string, folder: 'objects' | 'tmp'): string {
        const instanceIdHash = getInstanceIdHash();

        if (instanceIdHash === undefined) {
            throw new Error('Instance ID hash is not set');
        }

        return path.resolve(process.cwd(), storage) + path.sep + instanceIdHash + path.sep + folder;
    }

    /**
     *
     * @param fileName
     */
    public statTemporaryFile(fileName: string): Stats {
        const tmpFilePath = this.retrieveTemporaryFilePath(fileName);

        try {
            return fs.statSync(tmpFilePath);
        } catch (_e) {
            throw createError('FSE-ENOENT', {
                message: FS_ERRORS['FSE-ENOENT'].message,
                path: fileName
            });
        }
    }

    /**
     * Saves the content of the temporary file created in tmp one folder as Blob
     * @param _directoryPath
     * @param fileName
     */
    public async releaseTemporaryFile(
        _directoryPath: string,
        fileName: string
    ): Promise<SHA256Hash<BLOB>> {
        this.throwErrorForMacOSHiddenFiles(fileName);

        const readStream = fs.createReadStream(this.retrieveTemporaryFilePath(fileName));

        return new Promise((resolve, reject) => {
            const cryptoHashObj = createHash('sha256');

            readStream.once('error', _err => {
                reject(
                    createError('FSE-ENOENT', {
                        message: FS_ERRORS['FSE-ENOENT'].message,
                        path: fileName
                    })
                );
            });

            readStream.on('readable', () => {
                let chunk;

                while (null !== (chunk = readStream.read() as Buffer)) {
                    cryptoHashObj.update(chunk);
                }
            });

            readStream.once('end', () => {
                const hash = cryptoHashObj.digest('hex') as SHA256Hash<BLOB>;
                this.persistTemporaryFileAsBlob(fileName, hash)
                    .then(_ => resolve(hash))
                    .catch(_err =>
                        reject(
                            createError('FSE-ENOENT', {
                                message: FS_ERRORS['FSE-ENOENT'].message,
                                path: fileName
                            })
                        )
                    );
            });
        });
    }

    /**
     *
     * @param fileName
     */
    public retrieveTemporaryFilePath(fileName: string): string {
        this.throwErrorForMacOSHiddenFiles(fileName);

        const existingFile = this.fileToTemporaryFileMap.get(fileName);

        if (existingFile === undefined) {
            throw createError('FSE-ENOENT', {
                message: FS_ERRORS['FSE-ENOENT'].message,
                path: fileName
            });
        } else {
            return existingFile.temporaryFilePath;
        }
    }

    /**
     * Creates the temporary file in one tmp folder with a random name
     * @param fileName
     */
    public async createTemporaryFile(fileName: string): Promise<number> {
        this.throwErrorForMacOSHiddenFiles(fileName);

        const tmpFilePath =
            FuseTemporaryFilesManager.getOnePath(this.oneStoragePath, 'tmp') +
            path.sep +
            createTempFileName();

        try {
            const fd = fs.openSync(tmpFilePath, 'a');

            this.fileToTemporaryFileMap.set(fileName, {
                temporaryFilePath: tmpFilePath,
                temporaryFileDescriptor: fd
            });

            return fd;
        } catch (_e) {
            throw createError('FSE-ENOENT', {
                message: FS_ERRORS['FSE-ENOENT'].message,
                path: fileName
            });
        }
    }

    /**
     * Writes to the temporary file created in one tmp folder
     * @param filepath - Path to the file
     * @param buffer - Buffer containing data to write
     * @param length - Number of bytes to write
     * @param position - Position where writing should start
     * @returns Number of bytes written
     */
    public async writeToTemporaryFile(
        filepath: string,
        buffer: Buffer,
        length: number,
        position: number
    ): Promise<number> {
        const fileName = filepath.substring(filepath.lastIndexOf('/') + 1);
        this.throwErrorForMacOSHiddenFiles(fileName);

        const fileInfo = this.fileToTemporaryFileMap.get(fileName);

        if (fileInfo) {
            return new Promise((resolve, reject) => {
                fs.write(
                    fileInfo.temporaryFileDescriptor,
                    buffer,
                    0,
                    length,
                    position,
                    (err, writtenBytes, _buffer) => {
                        if (err) {
                            reject(err);
                        }
                        resolve(writtenBytes);
                    }
                );
            });
        }

        throw createError('FSE-ENOENT', {
            message: FS_ERRORS['FSE-ENOENT'].message,
            path: fileName
        });
    }

    /**
     * This function copied behaviour of moveFromTempToObjectSpace from
     * one.core/system-nodejs/storage-streams.ts
     *
     * Low-level functions for file-access don't throw standard Javascript errors, they throw
     * node.js SYSTEM errors. Ref.: https://nodejs.org/api/errors.html#errors_system_errors
     * When calling node.js fs methods we use .catch() instead of try/catch because
     *
     * 1. Only the former manages to enable async. stack trace creation (a feature available in
     *    recent node.js/V8)
     * 2. We also need to throw a createError(err) to get the stack trace. The one we get from
     * node.js does not have it. Our createError() method always creates a createError.
     *
     * @param temporaryFileName
     * @param persistedFileName
     */
    private async persistTemporaryFileAsBlob(
        temporaryFileName: string,
        persistedFileName: string
    ): Promise<FileCreationStatus> {
        const temporaryFile = this.fileToTemporaryFileMap.get(temporaryFileName);

        if (temporaryFile === undefined) {
            throw createError('SST-MV3', {
                name: 'FileNotFoundError',
                filename: temporaryFileName
            });
        }

        const persistedFilePath =
            FuseTemporaryFilesManager.getOnePath(this.oneStoragePath, 'objects') +
            path.sep +
            `${persistedFileName}`;

        /*  If renaming fails because the file already exists we delete the temporary file. The
         * context is the fact that ONE stores files under the SHA-256 of their contents, so if
         * something already exists we conclude the exact same file already exists, and there
         * is therefore no point in keeping the old one around.
         */
        return await stat(persistedFilePath)
            .then(stats => {
                if (stats.isFile()) {
                    // The target file already exists (and we assume it is the exact same contents)
                    return (
                        unlink(temporaryFile.temporaryFilePath)
                            // if it succeeded, return the {@link CREATION_STATUS.EXISTS}
                            .then(() => {
                                return new Promise<'exists'>((resolve, reject) =>
                                    fs.close(temporaryFile.temporaryFileDescriptor, err => {
                                        if (err) {
                                            reject(
                                                createError('SST-MV3', {
                                                    name: 'FileNotFoundError',
                                                    filename: temporaryFileName
                                                })
                                            );
                                        } else {
                                            this.fileToTemporaryFileMap.delete(temporaryFileName);
                                            resolve(CREATION_STATUS.EXISTS);
                                        }
                                    })
                                );
                            })
                            .catch((unlinkErr: NodeJS.ErrnoException) => {
                                if (unlinkErr.code === 'ENOENT') {
                                    // The file we were supposed to rename no longer exists.
                                    // While this is seemingly okay since the target already
                                    // exists so that it seems we've got what we wanted the
                                    // disappearance of the file is unexpected.
                                    throw createError('SST-MV2', {
                                        name: 'FileNotFoundError',
                                        filename: temporaryFileName
                                    });
                                }

                                throw createError('SST-MV6', unlinkErr);
                            })
                    );
                }

                // This is an "impossible" error, but you never know
                throw createError('SST-MV7', {
                    old: temporaryFile.temporaryFilePath,
                    new: persistedFilePath
                });
            })
            .catch((err: NodeJS.ErrnoException) => {
                if (err.code === 'ENOENT') {
                    // "No such file or directory" - perfect, go ahead and move the file to one
                    // objects space.
                    return rename(temporaryFile.temporaryFilePath, persistedFilePath)
                        .then(() => {
                            return new Promise<'new'>((resolve, reject) =>
                                fs.close(temporaryFile.temporaryFileDescriptor, closeErr => {
                                    if (closeErr) {
                                        reject(
                                            createError('SST-MV3', {
                                                name: 'FileNotFoundError',
                                                filename: temporaryFileName
                                            })
                                        );
                                    } else {
                                        this.fileToTemporaryFileMap.delete(temporaryFileName);
                                        resolve(CREATION_STATUS.NEW);
                                    }
                                })
                            );
                        })
                        .catch((renameErr: NodeJS.ErrnoException) => {
                            if (renameErr.code === 'ENOENT') {
                                throw createError('SST-MV3', {
                                    name: 'FileNotFoundError',
                                    filename: temporaryFileName
                                });
                            }

                            throw createError('SST-MV4', renameErr);
                        });
                }

                throw createError('SST-MV5', err);
            });
    }

    /**
     * Creates a temporary file for an existing file in the filesystem.
     * This is used when modifying existing files.
     *
     * @param fileName - The original file name
     * @param filePath - The full path to the original file
     * @returns The file descriptor of the temporary file
     */
    public async createTemporaryFileForExisting(
        fileName: string,
        filePath: string
    ): Promise<number> {
        this.throwErrorForMacOSHiddenFiles(fileName);

        try {
            // Check if the file exists in the filesystem
            const fileStat = await this.vfs.stat(filePath);
            if (!fileStat) {
                throw createError('FSE-ENOENT', {
                    message: FS_ERRORS['FSE-ENOENT'].message,
                    path: filePath
                });
            }
            
            // Create a temporary file path
            const tmpFilePath =
                FuseTemporaryFilesManager.getOnePath(this.oneStoragePath, 'tmp') +
                path.sep +
                createTempFileName();
            
            // Open the temporary file for writing
            const fd = fs.openSync(tmpFilePath, 'w+');
            
            // Read the content of the original file
            const readResult = await this.vfs.readFile(filePath);
            if (readResult && readResult.content) {
                // Write the content to the temporary file
                const content = Buffer.from(readResult.content);
                fs.writeSync(fd, content, 0, content.length, 0);
            }
            
            // Store the mapping of the file name to the temporary file
            this.fileToTemporaryFileMap.set(fileName, {
                temporaryFilePath: tmpFilePath,
                temporaryFileDescriptor: fd
            });
            
            return fd;
        } catch (error) {
            throw createError('FSE-ENOENT', {
                message: FS_ERRORS['FSE-ENOENT'].message,
                path: filePath,
                cause: error
            });
        }
    }

    private throwErrorForMacOSHiddenFiles(fileName: string): void {
        if (this.platform === 'darwin' && fileName.startsWith('.')) {
            throw createError('FSE-MACH', {
                message: FS_ERRORS['FSE-MACH'].message,
                path: fileName
            });
        }
    }
}
