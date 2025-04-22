import {objectEvents} from '@refinio/one.models/lib/misc/ObjectEventDispatcher.js';

let disconnectFns: Array<() => void> = [];

export function initLeuteLog(): void {
    disconnectFns.push(
        objectEvents.onNewVersion(
            result => {
                console.log(
                    `New ${result.obj.$type$} - id: ${
                        result.obj.profileId
                    }, personId: ${result.obj.personId.slice(
                        0,
                        8
                    )}, owner: ${result.obj.owner.slice(0, 8)}, dc: ${
                        result.obj.personDescription.length
                    }, ec: ${result.obj.communicationEndpoint.length}`
                );
            },
            'initLeuteLog: New profile version',
            'Profile'
        )
    );
    disconnectFns.push(
        objectEvents.onUnversionedObject(
            result => {
                console.log(
                    `New ${result.obj.$type$} - sender: ${result.obj.sender.slice(0, 8)}, text: ${
                        result.obj.text
                    }, ac: ${result.obj.attachments?.length || 0}`
                );
            },
            'initLeuteLog: New chat message',
            'ChatMessage'
        )
    );
}

export function shutdownLeuteLog(): void {
    for (const disconnectFn of disconnectFns) {
        disconnectFn();
    }
    disconnectFns = [];
}
