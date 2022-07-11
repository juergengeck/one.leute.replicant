import {getAllVersionMapEntries, getObject} from '@refinio/one.core/lib/storage';
import type {VersionMapEntry} from '@refinio/one.core/lib/storage';
import type {
    ChannelEntry,
    ChannelInfo,
    ChannelRegistryEntry
} from 'one.models/lib/recipes/ChannelRecipes';
import type {OneObjectTypes, Person} from '@refinio/one.core/lib/recipes';
import type {SHA256Hash, SHA256IdHash} from '@refinio/one.core/lib/util/type-checks';
import type {QuestionnaireResponses} from 'one.models/lib/recipes/QuestionnaireRecipes/QuestionnaireResponseRecipes';
import {calculateIdHashOfObj} from '@refinio/one.core/lib/util/object';
import {getNthVersionMapHash} from '@refinio/one.core/lib/version-map-query';
import {ChannelManager} from 'one.models/lib/models';
import type {
    QuestionnaireResponse,
    QuestionnaireResponseItem
} from 'one.models/lib/recipes/QuestionnaireRecipes/QuestionnaireResponseRecipes';
import type {OEvent} from 'one.models/lib/misc/OEvent';
import {createError} from '../errors';
import type {DocumentController, RestDocumentInfoResponse} from '../controllers/documentController';
import {createMessageBus} from '@refinio/one.core/lib/message-bus';
export const MessageBus = createMessageBus('ChannelUtils');

/**
 * @description: Consumes the entire chain of objects
 * @param {SHA256Hash<ChannelInfo>} channelHash
 * @returns {Promise<SHA256Hash<ChannelEntry>[]>}
 */
async function consumeChannelChain(
    channelHash: SHA256Hash<ChannelInfo>
): Promise<SHA256Hash<ChannelEntry>[]> {
    // get the newest channel by hash
    const newestChannel = await getObject(channelHash);
    const objects: SHA256Hash<ChannelEntry>[] = [];

    let channelHead = newestChannel.head;

    // get all the objects from the current one, because the channel info was not present in the latest one
    while (channelHead !== undefined) {
        const channelEntry = await getObject(channelHead);
        objects.push(channelHead);
        channelHead = channelEntry.previous;
    }
    return objects;
}

type ChannelEntryRestResponse = {
    syncTime: string;
    creationTime: string;
    fromChannel: string;
    dataHash: SHA256Hash<ChannelEntry>;
    patient: SHA256IdHash<Person>;
    data: OneObjectTypes | RestQuestionnaireResponses | RestDocumentInfoResponse;
};

type RestQuestionnaireResponseItem = {
    linkId: string;
    answer: string;
};

type RestQuestionnaireResponse = {
    resourceType: 'RestQuestionnaireResponse';
    questionnaire: QuestionnaireResponse['questionnaire'];
    status: QuestionnaireResponse['status'];
    item: RestQuestionnaireResponseItem[];
};

type RestQuestionnaireResponses = {
    $type$: 'RestQuestionnaireResponses';
    name?: QuestionnaireResponses['name'];
    type?: QuestionnaireResponses['type'];
    response: RestQuestionnaireResponse[];
};

let documentController: DocumentController;

/**
 * Initializes the documentController needed for one of the channel functions.
 *
 * @param {DocumentController} dc
 */
export function initChannelUtils(dc: DocumentController) {
    documentController = dc;
}

/**
 * Iterates over the channel registry to find the version matching the starting "from" date and channelId.
 * Compares channels over multiple registry versions to find differences.
 * Yields the ChannelEntryResponses in transformed for REST in chronological order.
 *
 * @param {number} date
 * @param {OEvent<() => void>} onCancel - if the request was canceled
 * @param {string} channelId
 * @returns {AsyncIterableIterator<ChannelEntryRestResponse>}
 */
export async function* retrieveObjectsFromChannelRegistry(
    date: number,
    onCancel: OEvent<() => void>,
    channelId?: string
): AsyncIterableIterator<ChannelEntryRestResponse> {
    if (documentController === undefined) {
        throw createError('CU-R1');
    }

    let cancel = false;
    let doesChannelExist = false;

    // listen on the cancel event
    onCancel(() => {
        MessageBus.send('log', `Request for ${channelId} canceled`);
        cancel = true;
    });

    // get all the channel registry versions
    const registryIdHash = await calculateIdHashOfObj({
        $type$: 'ChannelRegistry',
        id: 'ChannelRegistry'
    });
    const channelRegistryVersions = await getAllVersionMapEntries(registryIdHash);

    // find the version of the channel registry that has the timestamp >= date
    const channelRegistryUnExportedIndex = channelRegistryVersions.findIndex(
        (versionMapEntry: VersionMapEntry) => versionMapEntry.timestamp >= date
    );
    if (channelRegistryUnExportedIndex === -1) {
        throw createError('CU-R2', {channelId, since: new Date(date)});
    }

    // for each version, starting from the channelRegistryUnExportedIndex until the end
    // why channelRegistryVersions.length - 1; ? because we need the nextChannelsMap to compare, so that would be i + 1
    for (let i = channelRegistryUnExportedIndex; i < channelRegistryVersions.length - 1; i++) {
        // stop the iteration of cancel event was emitted
        if (cancel) {
            break;
        }
        // get the current channels map
        let currentChannelsMap = new Map<SHA256IdHash<ChannelInfo>, ChannelRegistryEntry>();
        for (const channel of (await getObject(channelRegistryVersions[i].hash)).channels) {
            currentChannelsMap.set(channel.channelInfoIdHash, channel);
        }

        // get the next iteration channels map to compare with
        let nextChannelsMap = new Map<SHA256IdHash<ChannelInfo>, ChannelRegistryEntry>();
        for (const channel of (await getObject(channelRegistryVersions[i + 1].hash)).channels) {
            nextChannelsMap.set(channel.channelInfoIdHash, channel);
        }

        const currentChannelKeys = Array.from(currentChannelsMap.keys());

        // iterate over all channels until the one with the matching channelId is found
        for (const key of currentChannelKeys) {
            // stop the iteration of cancel event was emitted
            if (cancel) {
                break;
            }
            const currentRegistryEntry = currentChannelsMap.get(key);
            const nextRegistryEntry = nextChannelsMap.get(key);
            if (!currentRegistryEntry || !nextRegistryEntry) {
                throw createError('CU-R3');
            }

            if (currentRegistryEntry.readVersionIndex === nextRegistryEntry.readVersionIndex) {
                continue;
            }

            const currentChannelInfoHash = await getNthVersionMapHash(
                key,
                currentRegistryEntry.readVersionIndex
            );
            const nextChannelInfoHash = await getNthVersionMapHash(
                key,
                nextRegistryEntry.readVersionIndex
            );
            const currentChannelInfo = await getObject(currentChannelInfoHash);

            const isSpecificChannelQueried =
                channelId !== undefined &&
                currentChannelInfo.id === channelId &&
                currentChannelInfoHash !== nextChannelInfoHash;

            const areAllChannelsQueried =
                channelId === undefined && currentChannelInfoHash !== nextChannelInfoHash;

            // found the channel with the specific channel queried or any channel if non where specified
            if (isSpecificChannelQueried || areAllChannelsQueried) {
                doesChannelExist = true;

                if (currentChannelInfo.head === undefined) {
                    /*
                     * We don't have the entry hashes yet but we have the start point channelInfoHash.head.
                     * consumeChannelChain takes the channelInfoHash and uses it to load the ChannelInfo and then
                     * traverses and collects all ChannelEntry hashes.
                     */
                    const nextChannelEntryHashes = await consumeChannelChain(nextChannelInfoHash);

                    for (const channelEntryHash of nextChannelEntryHashes) {
                        yield await loadChannelEntryAndConvertToChannelEntryRestResponse(
                            channelEntryHash,
                            channelRegistryVersions[i].timestamp,
                            currentChannelInfo
                        );
                    }
                } else {
                    const differences = ChannelManager.differencesIteratorMostCurrent(
                        nextChannelInfoHash,
                        currentChannelInfoHash
                    );

                    for await (const rawChannelEntry of differences) {
                        yield await loadChannelEntryAndConvertToChannelEntryRestResponse(
                            rawChannelEntry.channelEntryHash,
                            channelRegistryVersions[i].timestamp,
                            currentChannelInfo
                        );
                    }
                }
            }
        }
    }

    if (!doesChannelExist) {
        throw createError('CU-R4', {channelId, since: new Date(date)});
    }
}

/**
 * This function recursively follows all items nested in the toplevel item and
 * adds them to the itemsAccumulator array.
 * @param topLevelItem
 * @param itemsAccumulator
 */
function flattenItems(
    topLevelItem: QuestionnaireResponseItem[],
    itemsAccumulator: QuestionnaireResponseItem[]
) {
    for (const item of topLevelItem) {
        if (item.item) {
            flattenItems(item.item, itemsAccumulator);
        } else {
            itemsAccumulator.push(item);
        }
    }
}

/**
 * This function transforms from a ONE QuestionnaireResponse to the required REST response
 * The important changes are the QuestionnaireResponseItem answers
 * - From a answer array in ONE to a single specific answer.
 * - All nested answers are brought to the same toplevel.
 *
 * @param questionnaireResponses
 */
export function transformToRestQuestionnaireResponse(
    questionnaireResponses: QuestionnaireResponses
): RestQuestionnaireResponses {
    const response: RestQuestionnaireResponse[] = questionnaireResponses.response.map(
        questionnaireResponse => {
            // get all nested answers to the same level
            const flatQuestionnaireResponseItems: QuestionnaireResponseItem[] = [];
            flattenItems(questionnaireResponse.item, flatQuestionnaireResponseItems);

            const item: RestQuestionnaireResponseItem[] = flatQuestionnaireResponseItems.map(
                questionnaireResponseItem => {
                    /*
                    flattens the item answer to just contain only the specific answer value:
                    ### Before:
                     "answer": [
                                {
                                    "valueCoding": {
                                        "system": "http://uk-erlangen.de/freeda/valueCoding/NasopharyngealBlood_de",
                                        "version": "1.0",
                                        "code": "1"
                                    }
                                }
                            ]
                     ### After:
                      "answer": "1"
                     */
                    const {linkId, answer} = questionnaireResponseItem;
                    const restQuestionnaireResponseItem: RestQuestionnaireResponseItem = {
                        answer: '',
                        linkId
                    };

                    const flatAnswers = answer.map(elem => {
                        // elem has only one element which is either
                        // valueCoding or one of several others for which the action is the same
                        if (elem.valueCoding) {
                            return elem.valueCoding.code;
                        } else {
                            // @ts-ignore todo fix at some point
                            return elem[Object.keys(elem)[0]].toString();
                        }
                    });

                    // for the Freeda project we only have one answer
                    restQuestionnaireResponseItem.answer = flatAnswers[0];

                    return restQuestionnaireResponseItem;
                }
            );
            return {
                resourceType: 'RestQuestionnaireResponse',
                questionnaire: questionnaireResponse.questionnaire,
                status: questionnaireResponse.status,
                item
            };
        }
    );
    return {
        $type$: 'RestQuestionnaireResponses',
        name: questionnaireResponses.name,
        response,
        type: questionnaireResponses.type
    };
}

/**
 *
 * @param channelEntryHash
 * @param syncTime
 * @param currentChannelInfo
 */
async function loadChannelEntryAndConvertToChannelEntryRestResponse(
    channelEntryHash: SHA256Hash<ChannelEntry>,
    syncTime: number,
    currentChannelInfo: ChannelInfo
): Promise<ChannelEntryRestResponse> {
    const channelEntry: ChannelEntry = await getObject(channelEntryHash);
    const channelEntryData = await getObject(channelEntry.data);

    let data = await getObject(channelEntryData.data);

    if (currentChannelInfo.owner === undefined) {
        throw new Error('No owner of channel => no way to determine who sent this data.');
    }

    const result: ChannelEntryRestResponse = {
        syncTime: new Date(syncTime).toISOString(),
        creationTime: new Date(channelEntryData.timestamp).toISOString(),
        patient: currentChannelInfo.owner,
        fromChannel: currentChannelInfo.id,
        data,
        dataHash: channelEntryHash
    };

    if (data.$type$ === 'QuestionnaireResponses') {
        result.data = transformToRestQuestionnaireResponse(data);
    }

    if (data.$type$ === 'DocumentInfo_1_1_0' || data.$type$ === 'DocumentInfo') {
        result.data = documentController.transformToRestDocumentInfoResponse(data);
    }

    return result;
}
