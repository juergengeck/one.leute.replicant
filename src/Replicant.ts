import {existsSync, readdirSync} from 'fs';
import {rimraf} from 'rimraf';

import type {SHA256IdHash} from '@refinio/one.core/lib/util/type-checks.js';
import type {Person} from '@refinio/one.core/lib/recipes.js';
import {getIdObject} from '@refinio/one.core/lib/storage-versioned-objects.js';
import {isFunction} from '@refinio/one.core/lib/util/type-checks-basic.js';

import '@refinio/one.models/lib/recipes/Certificates/RightToDeclareTrustedKeysForEverybodyCertificate.js';
import type {IdentityWithSecrets} from '@refinio/one.models/lib/misc/IdentityExchange.js';
import ChannelManager from '@refinio/one.models/lib/models/ChannelManager.js';
import ConnectionsModel from '@refinio/one.models/lib/models/ConnectionsModel.js';
import ConsentModel from '@refinio/one.models/lib/models/ConsentModel.js';
import DocumentModel from '@refinio/one.models/lib/models/DocumentModel.js';
import JournalModel from '@refinio/one.models/lib/models/JournalModel.js';
import LeuteModel from '@refinio/one.models/lib/models/Leute/LeuteModel.js';
import QuestionnaireModel from '@refinio/one.models/lib/models/QuestionnaireModel.js';
import TopicModel from '@refinio/one.models/lib/models/Chat/TopicModel.js';
import IoMManager from '@refinio/one.models/lib/models/IoM/IoMManager.js';
import GroupModel from '@refinio/one.models/lib/models/Leute/GroupModel.js';
import Notifications from '@refinio/one.models/lib/models/Notifications.js';
import type {QueryOptions} from '@refinio/one.models/lib/models/ChannelManager.js';
import type {AnyObjectResult} from '@refinio/one.models/lib/misc/ObjectEventDispatcher.js';
import {objectEvents} from '@refinio/one.models/lib/misc/ObjectEventDispatcher.js';

import {Filer} from './filer/Filer.js';
import {fillMissingWithDefaults} from './misc/configHelper.js';
import {DefaultConnectionsModelConfig} from './misc/ConnectionsModelConfig.js';
import {
    initOneCoreInstance,
    oneCoreInstanceExists,
    oneCoreInstanceInformation,
    shutdownOneCoreInstance
} from './misc/OneCoreInit.js';
import AccessRightsManager from './AccessRightsManager.js';
import type {ReplicantConfig} from './ReplicantConfig.js';
import {DefaultReplicantConfig} from './ReplicantConfig.js';
import RestService from './rest/RestService.js';
import {initLeuteLog, shutdownLeuteLog} from './misc/LeuteLog.js';

export const questionnaireJournalType = 'QuestionnaireResponses';
export const personStatusJournalType = 'PersonStatus';
export const personImageJournalType = 'PersonImage';

/**
 * This class is the central component for the replicant.
 *
 * In order to start a replicant all you have to do is:
 *
 * const replicant = new Replicant({});
 * await replicant.init('my secret');
 *
 */
export default class Replicant {
    private readonly config: ReplicantConfig;

    private readonly accessRightsManager: AccessRightsManager;
    private readonly consentFile: ConsentModel;
    private readonly channelManager: ChannelManager;
    private readonly leuteModel: LeuteModel;
    private readonly questionnaires: QuestionnaireModel;
    private readonly connections: ConnectionsModel;
    private readonly iomManager: IoMManager;
    private readonly documents: DocumentModel;
    private readonly topicModel: TopicModel;
    private readonly journalModel: JournalModel;
    private readonly notifications: Notifications;
    private readonly filer?: Filer;
    private readonly restService?: RestService;

    constructor(config: Partial<ReplicantConfig>) {
        if (process.platform !== 'win32' && isFunction(process.getuid) && process.getuid() === 0) {
            throw new Error('You cannot start this process as root.');
        }

        this.config = fillMissingWithDefaults(config, DefaultReplicantConfig);

        this.leuteModel = new LeuteModel(
            this.config.commServerUrl,
            this.config.createEveryoneGroup
        );
        this.iomManager = new IoMManager(this.leuteModel, this.config.commServerUrl);
        this.channelManager = new ChannelManager(this.leuteModel);
        this.connections = new ConnectionsModel(
            this.leuteModel,
            fillMissingWithDefaults(this.config.connectionsConfig, DefaultConnectionsModelConfig)
        );
        this.consentFile = new ConsentModel();
        this.accessRightsManager = new AccessRightsManager(
            this.connections,
            this.channelManager,
            this.leuteModel
        );
        this.questionnaires = new QuestionnaireModel(this.channelManager);
        this.documents = new DocumentModel(this.channelManager);
        this.topicModel = new TopicModel(this.channelManager, this.leuteModel);
        this.notifications = new Notifications(this.channelManager);
        this.journalModel = new JournalModel([
            {
                event: this.leuteModel.onUpdated,
                retrieveFn: (queryOptions?: QueryOptions) =>
                    this.leuteModel.retrieveStatusesForJournal(queryOptions),
                eventType: personStatusJournalType
            },
            {
                event: this.leuteModel.onUpdated,
                retrieveFn: (queryOptions?: QueryOptions) =>
                    this.leuteModel.retrievePersonImagesForJournal(queryOptions),
                eventType: personImageJournalType
            },
            {
                event: this.questionnaires.onUpdated,
                retrieveFn: (queryOptions?: QueryOptions) =>
                    this.questionnaires.responsesIterator(queryOptions),
                eventType: questionnaireJournalType
            }
        ]);

        if (this.config.useFiler) {
            this.filer = new Filer(
                {
                    channelManager: this.channelManager,
                    connections: this.connections,
                    leuteModel: this.leuteModel,
                    notifications: this.notifications,
                    topicModel: this.topicModel,
                    iomManager: this.iomManager,
                    journalModel: this.journalModel,
                    questionnaireModel: this.questionnaires,
                    consentModel: this.consentFile
                },
                this.config.filerConfig
            );
        }

        if (this.config.useRestService) {
            this.restService = new RestService(this.connections, this.channelManager, this.config.restServiceConfig);
        }

        this.leuteModel.afterMainIdSwitch(
            (oldIdentity: SHA256IdHash<Person>, newIdentity: SHA256IdHash<Person>) => {
                this.leuteModel.trust
                    .certify(
                        'RightToDeclareTrustedKeysForEverybodyCertificate',
                        {
                            beneficiary: oldIdentity
                        },
                        newIdentity
                    )
                    .catch(console.error);
            }
        );
    }

    /**
     * Start the replicant.
     *
     * This will create a new or open an existing one instance and initialize all models.
     *
     * @param secret - The secret is used to unlock the one instance. It is only used to
     * derive the master keys used for decrypting data. (at the moment only private keys are
     * encrypted)
     */
    async start(secret: string): Promise<void> {
        await initOneCoreInstance(secret, this.config.directory);

        objectEvents.determinePriorityOverride = (result: AnyObjectResult) => {
            if (result.obj.$type$ === 'Person') {
                return 11;
            }

            if (result.obj.$type$ === 'Profile') {
                return 10;
            }

            return 0;
        };

        await objectEvents.init();
        initLeuteLog();

        await this.leuteModel.init();

        // Give the main identity the ability to define trusted keys
        const myMainId = await this.leuteModel.myMainIdentity();
        await this.leuteModel.trust.certify('RightToDeclareTrustedKeysForEverybodyCertificate', {
            beneficiary: myMainId
        });

        await this.iomManager.init();
        await this.channelManager.init();
        await this.consentFile.init(this.channelManager);
        await this.questionnaires.init();
        await this.accessRightsManager.init({
            iom: (await this.iomManager.iomGroup()).groupIdHash,
            everyone: this.config.createEveryoneGroup
                ? (
                      await GroupModel.constructFromLatestProfileVersionByGroupName(
                          LeuteModel.EVERYONE_GROUP_NAME
                      )
                  ).groupIdHash
                : undefined
        });
        await this.documents.init();
        await this.topicModel.init();
        await this.connections.init();
        await this.journalModel.init();

        if (this.filer) {
            await this.filer.init();
        }

        if (this.restService) {
            await this.restService.init(this.config.directory);
        }

        // Special stuff after init
        await this.topicModel.createGlueTopic();
        await this.topicModel.createEveryoneTopic();
        await this.setPersonNameToInitialIdentityIfNone();
    }

    /**
     * Stop the replicant.
     */
    public async stop(): Promise<void> {
        for (const component of [
            this.connections,
            this.topicModel,
            this.questionnaires,
            this.consentFile,
            this.channelManager,
            this.documents,
            this.iomManager,
            this.leuteModel,
            this.accessRightsManager,
            this.filer,
            this.restService,
            this.journalModel
        ]) {
            try {
                if (component) {
                    // eslint-disable-next-line no-await-in-loop
                    await component.shutdown();
                }
            } catch (e) {
                console.error(e);
            }
        }

        shutdownLeuteLog();
        await objectEvents.shutdown();

        shutdownOneCoreInstance();
    }

    /**
     * This can be used to create a new one.core instance if none exists.
     *
     * This function has more options how to initialize the one.core instance compared to just using
     * the default creation done by start().
     *
     * @param identity - The identity file used to initialize the instance.
     * @param secret - The secret used to set up the instance.
     * @param directory - The directory in which to store the data.
     * @throws if an instance already exists.
     *
     */
    public static async createReplicantInstance(
        identity: IdentityWithSecrets,
        secret: string,
        directory: string = DefaultReplicantConfig.directory
    ): Promise<void> {
        await initOneCoreInstance(secret, directory, identity);
        shutdownOneCoreInstance();
    }

    /**
     * Returns whether an instance exists in the given directory.
     *
     * @param directory - The directory in which to store the data.
     */
    public static async instanceExists(
        directory: string = DefaultReplicantConfig.directory
    ): Promise<boolean> {
        return oneCoreInstanceExists(directory);
    }

    /**
     * Returns the information used to initialize the one.core instance (except the secret).
     *
     * @param directory - The directory in which to store the data.
     */
    public static async getInstanceInformation(
        directory: string = DefaultReplicantConfig.directory
    ): Promise<{personEmail: string; instanceName: string}> {
        return oneCoreInstanceInformation(directory);
    }

    /**
     * Deletes the instance by eradicating all data in the data folder.
     *
     * Note: This whole file tries to assure that only one instance lives in the specified data
     * folder. But there might be exceptions e.g. if you manually delete the key value stores or
     * copy data in the data folder manually. So beware, that this call will delete the whole
     * directory.
     *
     * @param directory - The directory in which to store the data.
     */
    public static async deleteInstance(
        directory: string = DefaultReplicantConfig.directory
    ): Promise<void> {
        // This check assures, that data is only deleted if we find the key value store.
        // Otherwise we could potentially kill directories that we didn't want to delete if the
        // config file or the working directory is wrong.
        if (!(await Replicant.instanceExists(directory))) {
            return;
        }

        if (existsSync(directory)) {
            const files = readdirSync(directory);

            if (files.length > 0) {
                rimraf.sync(directory);
            }
        }
    }

    /**
     * Adds a name to our own main profile.
     */
    private async setPersonNameToInitialIdentityIfNone(): Promise<void> {
        const me = await this.leuteModel.me();

        // If we have more than one identity, then we already had an IoM pairing => no fiddling
        // with the new IoM identity.
        if (me.identities().length !== 1) {
            return;
        }

        const myMainProfile = await me.mainProfile();

        if (myMainProfile.descriptionsOfType('PersonName').length === 0) {
            const person = await getIdObject(myMainProfile.personId);
            myMainProfile.personDescriptions.push({
                $type$: 'PersonName',
                name: `Initial Replicant Identity ${person.email.slice(0, 8)}`
            });
            await myMainProfile.saveAndLoad();
        }
    }
}
