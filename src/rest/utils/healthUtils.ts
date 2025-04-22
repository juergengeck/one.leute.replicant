import type {ConnectionInfo} from '@refinio/one.models/lib/misc/ConnectionEstablishment/LeuteConnectionsModule.js';
import {getObject} from '@refinio/one.core/lib/storage-unversioned-objects.js';
import {getAllVersionMapEntries} from '@refinio/one.core/lib/version-map-query.js';
import {calculateIdHashOfObj} from '@refinio/one.core/lib/util/object.js';
import type {Chum, Instance, Person, WebsocketStatistics} from '@refinio/one.core/lib/recipes.js';
import type {SHA256Hash, SHA256IdHash} from '@refinio/one.core/lib/util/type-checks.js';

export type ConnectionGeneralInformation = {active: 0; inactive: 0};

type ExtractedChumError = {
    [key: string]: {occurred: number; code: number; name: string; reason: string};
};

type ObjectStatistics = {
    AtoB: number;
    BtoA: number;
};

export type ExtractedChumInformation = {
    firstTimeRunning: boolean; // A chum object is persisted in ONE after it ended, so in the first time use of a connection
    // we can't get chum information
    remotePersonId: SHA256IdHash<Person>; // remote person id
    remoteInstanceId: SHA256IdHash<Instance>; // remote instance id
    localPersonId: SHA256IdHash<Person>; // local person id
    localInstanceId: SHA256IdHash<Instance>; // local instance id
    chumStatistics?: WebsocketStatistics; // how many requests has been sent
    objectStatistics?: ObjectStatistics; // how many objects has been sent
    chumErrors?: ExtractedChumError; // unified chum errors - how many errors of a type it encountered
};

/**
 * Extracts chums information
 * @param {ConnectionInfo[]} connectionsInfo
 */
export async function retrieveChumInformation(
    connectionsInfo: ConnectionInfo[]
): Promise<ExtractedChumInformation[]> {
    return await Promise.all(
        connectionsInfo.map(async (conn: ConnectionInfo) => {
            // the field "name" and "instance" are hardcoded plan params in the one.models/src/models/ConnectionsModel
            // note that it might be the subject of change in the future. Currently we assume they won't change.
            const chumIdHash = await calculateIdHashOfObj({
                $type$: 'Chum',
                name: 'ConnectionsChum',
                instance: ['local', 'remote'],
                person: [conn.remotePersonId, conn.localPersonId]
            });

            const promisedChumInformation: Promise<ExtractedChumInformation> = new Promise(
                (resolve, rejected) => {
                    getAllVersionMapEntries(chumIdHash)
                        .then(async versionMapEntries => {
                            // if the function call succeeded, there are no more point of failures
                            const chumVersionHashes = versionMapEntries.map(
                                versionMapEntry => versionMapEntry.hash
                            );

                            const {errors, chumStatistics, objectsStatistics} =
                                await retrieveTotalOfChumsErrorWithStatistics(chumVersionHashes);

                            const reducedChumErrors = unifyChumErrors(errors);

                            resolve(
                                createChumInformationContainer(
                                    conn,
                                    false,
                                    objectsStatistics,
                                    chumStatistics,
                                    reducedChumErrors
                                )
                            );
                        })
                        .catch(err => {
                            // The chum object may not exists because the connection was not ended yet
                            if (err.name === 'FileNotFoundError') {
                                resolve(createChumInformationContainer(conn, true));
                            } else {
                                // in case another error occurred, reject the promise
                                rejected(err);
                            }
                        });
                }
            );

            return await promisedChumInformation;
        })
    );
}

/**
 * Retrieves the number of active & inactive connections
 * @param {ConnectionInfo[]} connectionsInfo
 */
export async function retrieveConnectionsNumber(
    connectionsInfo: ConnectionInfo[]
): Promise<ConnectionGeneralInformation> {
    const connectionsHealthData: ConnectionGeneralInformation = {active: 0, inactive: 0};
    connectionsInfo.forEach((conn: ConnectionInfo) => {
        conn.isConnected ? connectionsHealthData.active++ : connectionsHealthData.inactive++;
    });
    return connectionsHealthData;
}

// ------------------------------------------- NOT-EXPORTED-HELPERS -------------------------------------------

/**
 * Removes the duplicates and unifies them into a single field with their information
 * @param {Error[]} totalOfChumErrors
 */
function unifyChumErrors(totalOfChumErrors: Error[]): ExtractedChumError {
    // Reduce errors array (remove the duplicates and unify them)
    return totalOfChumErrors.reduce(function (
        accumulator: ExtractedChumError,
        // ONE.CORE errors has those fields, but the type is missing
        current: Error & {code: number; name: string; reason: string} & any
    ) {
        const errorOccurred = accumulator[current.message]
            ? (accumulator[current.message].occurred || 0) + 1
            : 1;
        accumulator[current.message] = {
            occurred: errorOccurred,
            code: current.code,
            name: current.name,
            reason: current.reason
        };
        return accumulator;
    }, {});
}

/**
 * Retrieves all the chum errors & statistics from the hashes
 * @param {SHA256Hash<Chum>[]} chumVersionHashes
 */
async function retrieveTotalOfChumsErrorWithStatistics(
    chumVersionHashes: SHA256Hash<Chum>[]
): Promise<{
    errors: Error[];
    chumStatistics: WebsocketStatistics;
    objectsStatistics: ObjectStatistics;
}> {
    const totalOfWebSocketStatistics: WebsocketStatistics = {
        requestsSentTotal: 0,
        requestsReceivedTotal: 0,
        requestsReceivedInvalid: 0
    };

    const totalOfObjectStatistics = {
        AtoB: 0,
        BtoA: 0
    };

    const totalOfChumErrors: Error[] = (
        await Promise.all(
            chumVersionHashes.map(async (chumHash: SHA256Hash<Chum>) => {
                const chumObject = await getObject(chumHash);

                // If the chums has statistics, add them to the overallObjectStatistics on the fly
                // this could be moved to another loop, but it saves time to not explode the object twice
                if (chumObject.statistics) {
                    totalOfWebSocketStatistics.requestsSentTotal +=
                        chumObject.statistics.requestsSentTotal;
                    totalOfWebSocketStatistics.requestsReceivedTotal +=
                        chumObject.statistics.requestsReceivedTotal;
                    totalOfWebSocketStatistics.requestsReceivedInvalid +=
                        chumObject.statistics.requestsReceivedInvalid;
                }

                // Check for how many objects were sent
                totalOfObjectStatistics.AtoB += chumObject.AtoBObjects.length;
                totalOfObjectStatistics.AtoB += chumObject.AtoBIdObjects.length;
                totalOfObjectStatistics.AtoB += chumObject.AtoBBlob.length;
                totalOfObjectStatistics.AtoB += chumObject.AtoBClob.length;
                totalOfObjectStatistics.BtoA += chumObject.BtoAObjects.length;
                totalOfObjectStatistics.BtoA += chumObject.BtoAIdObjects.length;
                totalOfObjectStatistics.BtoA += chumObject.BtoABlob.length;
                totalOfObjectStatistics.BtoA += chumObject.BtoAClob.length;
                return chumObject.errors;
            })
        )
    ).reduce((accumulator, item) => accumulator.concat(item), []);
    return {
        errors: totalOfChumErrors,
        chumStatistics: totalOfWebSocketStatistics,
        objectsStatistics: totalOfObjectStatistics
    };
}

/**
 * Creates {@link ExtractedChumInformation} object based on the params
 * @param {ConnectionInfo} conn - Connection Details
 * @param {boolean} firstTimeRunning - A chum object is saved right after it ended
 * @param {ObjectStatistics} objectsStatistics - optional, this might not exists if firstTimeRunning is set on true
 * @param {WebsocketStatistics} chumStatistics - optional, this might not exists if firstTimeRunning is set on true
 * @param {ExtractedChumError} reducedChumErrors - optional, this might not exists if firstTimeRunning is set on true
 */
function createChumInformationContainer(
    conn: ConnectionInfo,
    firstTimeRunning: boolean,
    objectsStatistics?: ObjectStatistics,
    chumStatistics?: WebsocketStatistics,
    reducedChumErrors?: ExtractedChumError
): ExtractedChumInformation {
    return {
        firstTimeRunning: firstTimeRunning,
        remotePersonId: conn.remotePersonId,
        remoteInstanceId: conn.remoteInstanceId,
        localPersonId: conn.localPersonId,
        localInstanceId: conn.localInstanceId,
        objectStatistics: objectsStatistics,
        chumStatistics: chumStatistics,
        chumErrors: reducedChumErrors
    };
}
