import type {OneObjectTypes, Person} from '@refinio/one.core/lib/recipes.js';
import type {SHA256Hash, SHA256IdHash} from '@refinio/one.core/lib/util/type-checks.js';
import {createMessageBus} from '@refinio/one.core/lib/message-bus.js';

import type {LinkedListEntry, ChannelInfo} from '@refinio/one.models/lib/recipes/ChannelRecipes.js';

import type {
    DocumentController,
    RestDocumentInfoResponse
} from '../controllers/documentController.js';
import type { ObjectData } from '@refinio/one.models/lib/models/ChannelManager.js';

export const MessageBus = createMessageBus('ChannelUtils');

type ChannelEntryRestResponse = {
    creationTime: string;
    fromChannel: string;
    dataHash: SHA256Hash<LinkedListEntry>;
    owner: SHA256IdHash<Person>;
    data: OneObjectTypes | RestDocumentInfoResponse;
};

/**
 *
 * @param channelEntryHash
 * @param syncTime
 * @param currentChannelInfo
 */
export async function loadChannelEntryAndConvertToChannelEntryRestResponse(
    channelEntry: ObjectData<OneObjectTypes>,
    documentController: DocumentController
): Promise<ChannelEntryRestResponse> {
    if (channelEntry.channelOwner === undefined) {
        throw new Error('No owner of channel => no way to determine who sent this data.');
    }

    const result: ChannelEntryRestResponse = {
        creationTime: new Date(channelEntry.creationTime).toISOString(),
        owner: channelEntry.channelOwner,
        fromChannel: channelEntry.channelId,
        data: channelEntry.data,
        dataHash: channelEntry.dataHash as SHA256Hash<LinkedListEntry>
    };

    if (channelEntry.data.$type$ === 'DocumentInfo_1_1_0' || channelEntry.data.$type$ === 'DocumentInfo') {
        result.data = documentController.transformToRestDocumentInfoResponse(channelEntry.data);
    }

    return result;
}
