import {createMessageBus} from '@refinio/one.core/lib/message-bus';
const MessageBus = createMessageBus('index.ts');

import {start} from '@refinio/one.core/lib/logger';
import {
    ChannelManager,
    ConnectionsModel,
    DocumentModel,
    InstancesModel,
    LeuteModel,
    QuestionnaireModel
} from 'one.models/lib/models';
import {closeInstance, getInstanceOwnerIdHash, initInstance} from '@refinio/one.core/lib/instance';
import RecipesStable from 'one.models/lib/recipes/recipes-stable';
import RecipesExperimental from 'one.models/lib/recipes/recipes-experimental';
import {importModules} from 'one.models/lib/tools/cliHelpers';
import {loadOrCreateDefaultConfig} from './config';
import {
    readIdentityWithSecretsFile,
    readOrCreateIdentityWithSecretsFile
} from 'one.models/lib/misc/IdentityExchange-fs';
import {convertIdentityToInstanceOptions} from 'one.models/lib/misc/IdentityExchange';
import oneModules from 'one.models/lib/generated/oneModules';
import ConsentModel from 'one.models/lib/models/ConsentModel';
import {startRestService, stopRestService} from './rest/server';

/**
 * Enable the logger with the specified types.
 *
 * @param logTypes
 */
function enableLogger(
    logTypes: ('error' | 'alert' | 'log' | 'debug')[] = ['error', 'alert', 'log']
): void {
    // Start the logger
    start({
        includeInstanceName: false,
        includeTimestamp: true,
        types: logTypes
    });
    process.on('unhandledRejection', (err: Error) => {
        MessageBus.send('error', err);
    });
}

// #### Main Program ####

(async () => {
    // Load the configuration
    const config = await loadOrCreateDefaultConfig('config.json');

    // Configure logging
    if (config.enableLogging) {
        enableLogger(config.logTypes);
    }

    // Load the users identity
    const clinicId = config.generateIdentityIfNotExist
        ? await readOrCreateIdentityWithSecretsFile(config.secretIdentityFile, config.commServerUrl)
        : await readIdentityWithSecretsFile(config.secretIdentityFile);

    // Login user
    MessageBus.send('log', 'Create instance');
    await initInstance({
        ...convertIdentityToInstanceOptions(clinicId, 'dummy'),
        encryptStorage: false,
        directory: config.oneDir,
        initialRecipes: [...RecipesStable, ...RecipesExperimental]
    });
    await importModules(oneModules);

    // Construct models
    MessageBus.send('log', 'Construct models');
    const instances = new InstancesModel();
    const leute = new LeuteModel(instances, config.commServerUrl, false);
    const connections = new ConnectionsModel(leute, instances, {
        commServerUrl: config.commServerUrl,
        acceptIncomingConnections: true,
        acceptUnknownInstances: true,
        acceptUnknownPersons: true,
        allowOneTimeAuth: true,
        authTokenExpirationDuration: 15000,
        allowSetAuthGroup: true,
        establishOutgoingConnections: true
    });

    // Construct models for the REST interface
    const channelManager = new ChannelManager();
    const questionnaires = new QuestionnaireModel(channelManager);
    const consent = new ConsentModel();
    const documentModel = new DocumentModel(channelManager);

    // Initialize models
    MessageBus.send('log', 'Initialize models');
    await instances.init('secret');
    await leute.init();
    await connections.init();

    // Initialize models needed for the REST interface
    await channelManager.init(getInstanceOwnerIdHash());
    await questionnaires.init();
    await consent.init(channelManager);
    await documentModel.init();

    // Start REST
    await startRestService(
        connections,
        config.restPort,
        config.hostName,
        config.restPassword,
        config.oneDir
    );

    // Configure shutdown of models
    const shutdown = async () => {
        MessageBus.send('log', 'Shutdown models');
        await instances.shutdown().catch(console.error);
        await leute.shutdown().catch(console.error);
        await connections.shutdown().catch(console.error);

        // Shutdown REST models
        await channelManager.shutdown().catch(console.error);
        await questionnaires.shutdown().catch(console.error);
        await consent.shutdown().catch(console.error);
        await documentModel.shutdown().catch(console.error);

        MessageBus.send('log', 'Shutdown REST server');
        await stopRestService();

        MessageBus.send('log', 'Close instance');
        closeInstance();
    };

    process.once('SIGINT', () => {
        shutdown().catch(console.error);
    });
})();
