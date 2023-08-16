import {COLOR} from '@refinio/one.core/lib/logger';
import type {IFileSystem} from '@refinio/one.models/lib/fileSystems/IFileSystem';
import type {ConnectionsModel, JournalModel, QuestionnaireModel} from '@refinio/one.models/lib/models';
import type {ChannelManager, LeuteModel, TopicModel} from '@refinio/one.models/lib/models';
//consent model added for digionko
import type {ConsentModel} from '@refinio/one.models/lib/models';
import type IoMManager from '@refinio/one.models/lib/models/IoM/IoMManager';
import type Notifications from '@refinio/one.models/lib/models/Notifications';

import TemporaryFileSystem from '@refinio/one.models/lib/fileSystems/TemporaryFileSystem';
import ObjectsFileSystem from '@refinio/one.models/lib/fileSystems/ObjectsFileSystem';
import DebugFileSystem from '@refinio/one.models/lib/fileSystems/DebugFileSystem';
import TypesFileSystem from '@refinio/one.models/lib/fileSystems/TypesFileSystem';
import PairingFileSystem from '@refinio/one.models/lib/fileSystems/PairingFileSystem';
import ChatFileSystem from '@refinio/one.models/lib/fileSystems/ChatFileSystem';
import ProfilesFileSystem from '@refinio/one.models/lib/fileSystems/ProfilesFileSystem';
import JournalFileSystem from '@refinio/one.models/lib/fileSystems/JournalFileSystem';
import QuestionnairesFileSystem from '@refinio/one.models/lib/fileSystems/QuestionnairesFileSystem';

import {PLATFORMS} from '@refinio/one.core/lib/platforms';
import {platform} from '@refinio/one.core/lib/system/platform';
import {COMMIT_HASH} from '../commit-hash';
import {DefaultFilerConfig} from './FilerConfig';
import type {FilerConfig} from './FilerConfig';

import {FuseFrontend} from './FuseFrontend';
import {fillMissingWithDefaults} from '../misc/configHelper';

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
        if (platform !== PLATFORMS.NODE_JS) {
            throw new Error('Fuse can only be mounted on nodejs');
        }

        const rootFileSystem = await this.setupRootFileSystem();

        const fuseFrontend = new FuseFrontend();
        await fuseFrontend.start(rootFileSystem, this.config.mountPoint, this.config.logCalls);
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
