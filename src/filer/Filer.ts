import {COLOR} from '@refinio/one.core/lib/logger.js';
import {isNode} from '@refinio/one.core/lib/system/platform.js';

import type {IFileSystem} from '@refinio/one.models/lib/fileSystems/IFileSystem.js';
import type ConnectionsModel from '@refinio/one.models/lib/models/ConnectionsModel.js';
import type JournalModel from '@refinio/one.models/lib/models/JournalModel.js';
import type QuestionnaireModel from '@refinio/one.models/lib/models/QuestionnaireModel.js';
import type ChannelManager from '@refinio/one.models/lib/models/ChannelManager.js';
import type LeuteModel from '@refinio/one.models/lib/models/Leute/LeuteModel.js';
import type TopicModel from '@refinio/one.models/lib/models/Chat/TopicModel.js';
//consent model added for digionko
import type ConsentModel from '@refinio/one.models/lib/models/ConsentModel.js';
import type IoMManager from '@refinio/one.models/lib/models/IoM/IoMManager.js';
import type Notifications from '@refinio/one.models/lib/models/Notifications.js';
import TemporaryFileSystem from '@refinio/one.models/lib/fileSystems/TemporaryFileSystem.js';
import ObjectsFileSystem from '@refinio/one.models/lib/fileSystems/ObjectsFileSystem.js';
import DebugFileSystem from '@refinio/one.models/lib/fileSystems/DebugFileSystem.js';
import TypesFileSystem from '@refinio/one.models/lib/fileSystems/TypesFileSystem.js';
import PairingFileSystem from '@refinio/one.models/lib/fileSystems/PairingFileSystem.js';
import ChatFileSystem from '@refinio/one.models/lib/fileSystems/ChatFileSystem.js';
import ProfilesFileSystem from '@refinio/one.models/lib/fileSystems/ProfilesFileSystem.js';
import JournalFileSystem from '@refinio/one.models/lib/fileSystems/JournalFileSystem.js';
import QuestionnairesFileSystem from '@refinio/one.models/lib/fileSystems/QuestionnairesFileSystem.js';

import {COMMIT_HASH} from '../commit-hash.js';
import {DefaultFilerConfig} from './FilerConfig.js';
import type {FilerConfig} from './FilerConfig.js';

import {FuseFrontend} from './FuseFrontend.js';
import {fillMissingWithDefaults} from '../misc/configHelper.js';

export interface FilerModels {
    channelManager: ChannelManager;
    connections: ConnectionsModel;
    leuteModel: LeuteModel;
    notifications: Notifications;
    topicModel: TopicModel;
    iomManager: IoMManager;
    journalModel: JournalModel;
    questionnaireModel: QuestionnaireModel;
    consentModel: ConsentModel;
}

/**
 * This class represents the main starting point for `one.filer`
 *
 * It has a default composition of file systems. See setupRootFileSystem for details.
 */
export class Filer {
    private readonly models: FilerModels;
    private readonly config: FilerConfig;
    private shutdownFunctions: Array<() => Promise<void>> = [];

    constructor(models: FilerModels, config: Partial<FilerConfig>) {
        this.config = fillMissingWithDefaults(config, DefaultFilerConfig);
        this.models = models;
    }

    /**
     * Init the filer by setting up file systems and mounting fuse.
     */
    async init(): Promise<void> {
        if (!isNode) {
            throw new Error('Fuse can only be mounted on nodejs');
        }

        const rootFileSystem = await this.setupRootFileSystem();

        const fuseFrontend = new FuseFrontend();
        await fuseFrontend.start(
            rootFileSystem, 
            this.config.mountPoint, 
            this.config.logCalls,
            this.config.fuseOptions
        );
        this.shutdownFunctions.push(fuseFrontend.stop.bind(fuseFrontend));

        console.log(
            `${COLOR.FG_GREEN}[info]: Filer file system was mounted at ${this.config.mountPoint}${COLOR.OFF}`
        );
    }

    /**
     * Shutdown filer.
     */
    async shutdown(): Promise<void> {
        for await (const fn of this.shutdownFunctions) {
            try {
                await fn();
            } catch (e) {
                console.error('Filer: Failed to execute shutdown routine', e);
            }
        }
        this.shutdownFunctions = [];
    }

    /**
     * Set up the root filesystem by mounting all wanted filesystems.
     */
    private async setupRootFileSystem(): Promise<IFileSystem> {
        const chatFileSystem = new ChatFileSystem(
            this.models.leuteModel,
            this.models.topicModel,
            this.models.channelManager,
            this.models.notifications,
            '/objects'
        );
        const debugFileSystem = new DebugFileSystem(
            this.models.leuteModel,
            this.models.topicModel,
            this.models.connections,
            this.models.channelManager
        );
        const pairingFileSystem = new PairingFileSystem(
            this.models.connections,
            this.models.iomManager,
            this.config.pairingUrl,
            this.config.iomMode
        );
        const objectsFileSystem = new ObjectsFileSystem();
        const typesFileSystem = new TypesFileSystem();
        const profilesFileSystem = new ProfilesFileSystem(this.models.leuteModel);
        const journalFileSystem = new JournalFileSystem(this.models.journalModel);
        const questionnairesFileSystem = new QuestionnairesFileSystem(
            this.models.questionnaireModel
        );

        debugFileSystem.commitHash = COMMIT_HASH;

        const rootFileSystem = new TemporaryFileSystem();
        await rootFileSystem.mountFileSystem('/chats', chatFileSystem);
        await rootFileSystem.mountFileSystem('/debug', debugFileSystem);
        await rootFileSystem.mountFileSystem('/invites', pairingFileSystem);
        await rootFileSystem.mountFileSystem('/objects', objectsFileSystem);
        await rootFileSystem.mountFileSystem('/types', typesFileSystem);
        await rootFileSystem.mountFileSystem('/profiles', profilesFileSystem);
        await rootFileSystem.mountFileSystem('/journal', journalFileSystem);
        await rootFileSystem.mountFileSystem('/questionnaires', questionnairesFileSystem);

        return rootFileSystem;
    }
}
