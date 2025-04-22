import {expect, use} from 'chai';
import chaiHttp from 'chai-http';

import '@refinio/one.core/lib/system/load-nodejs.js';
import {createRandomString} from '@refinio/one.core/lib/system/crypto-helpers.js';
import {closeAndDeleteCurrentInstance, initInstance} from '@refinio/one.core/lib/instance.js';
import {readBlobAsArrayBuffer} from '@refinio/one.core/lib/storage-blob.js';

import RecipesStable from '@refinio/one.models/lib/recipes/recipes-stable.js';
import RecipesExperimental from '@refinio/one.models/lib/recipes/recipes-experimental.js';
import CertificateRecipes from '@refinio/one.models/lib/recipes/Certificates/CertificateRecipes.js';
import SignatureRecipes, {
    SignatureReverseMaps
} from '@refinio/one.models/lib/recipes/SignatureRecipes.js';
import ChannelManager from '@refinio/one.models/lib/models/ChannelManager.js';
import ConnectionsModel from '@refinio/one.models/lib/models/ConnectionsModel.js';
import ConsentModel from '@refinio/one.models/lib/models/ConsentModel.js';
import DocumentModel from '@refinio/one.models/lib/models/DocumentModel.js';
import LeuteModel from '@refinio/one.models/lib/models/Leute/LeuteModel.js';
import {buildTestFile} from '@refinio/one.models/test/_helpers.js';
import {
    AcceptedMimeType,
    type DocumentInfo_1_1_0
} from '@refinio/one.models/lib/recipes/DocumentRecipes/DocumentRecipes_1_1_0.js';
import type {DocumentInfo} from '@refinio/one.models/lib/models/DocumentModel.js';
import {storeFileWithBlobDescriptor} from '@refinio/one.models/lib/misc/storeFileWithBlobDescriptor.js';
import {storeUnversionedObject} from '@refinio/one.core/lib/storage-unversioned-objects.js';
import {sign} from '@refinio/one.models/lib/misc/Signature.js';
import type {Consent} from "@refinio/one.models/lib/models/ConsentModel.js";
import RestService from '../lib/rest/RestService.js';


// REST Server
const PORT = 9004;
const HOST_NAME = 'replicant.leute.dev.refinio.one';
const REST_PASSWORD = 'ForTestPurposesOnly;)';
let signedAccessToken = '';

// URLS
const mainUrl = '/api/v1';
const authMainUrl = '/auth';
const authLoginUrl = '/login';
const channelsMainUrl = '/channels';
const channelsExportUrl = '/export';
const documentUrl = '/document';
const healthUrl = '/health';
const BASE_URL = 'localhost:' + PORT;
const AUTH_URL = mainUrl + authMainUrl + authLoginUrl;
const CHANNELS_EXPORT_URL = mainUrl + channelsMainUrl + channelsExportUrl;
const DOCUMENT_URL = mainUrl + documentUrl;
const HEALTH_URL = mainUrl + healthUrl;
const agent = use(chaiHttp).request(BASE_URL);

// TEST Data
const channelIds = ['questionnaireResponse', 'consent', 'bodyTemperature', 'diary'];
const howMany = 10;

const commServerUrl = 'wss://comm.dev.refinio.one';
let leute: LeuteModel;
let connections: ConnectionsModel;
let channelManager: ChannelManager;
let documentModel: DocumentModel;
let expectedDocument: DocumentInfo_1_1_0 | undefined;
let restService: RestService;

describe('Rest test', () => {
    before(async () => {
        await initInstance({
            name: 'testName',
            email: 'testemail@refinio.net',
            secret: 'dummy',
            wipeStorage: true,
            encryptStorage: false,
            directory: 'test/testDb',
            initialRecipes: [
                ...RecipesStable,
                ...RecipesExperimental,
                ...CertificateRecipes,
                ...SignatureRecipes
            ],
            initiallyEnabledReverseMapTypes: new Map([...SignatureReverseMaps])
        });

        leute = new LeuteModel(commServerUrl, false);
        channelManager = new ChannelManager(leute);
        documentModel = new DocumentModel(channelManager);
        connections = new ConnectionsModel(leute, {
            commServerUrl,
            acceptIncomingConnections: true,
            acceptUnknownInstances: true,
            acceptUnknownPersons: true,
            allowPairing: true,
            pairingTokenExpirationDuration: 15000,
            establishOutgoingConnections: true
        });
        restService = new RestService(connections, channelManager, {
            restPort: PORT,
            hostName: HOST_NAME,
            restPassword: REST_PASSWORD
        });

        // Initialize models
        await leute.init();
        await connections.init();
        await channelManager.init();
        await documentModel.init();
        await restService.init('test/testDb');

        /*
         Create the tested channels and populate them with data

         Because we only test the rest responses and not the models themselves
         it is enough to directly create the channels without initializing the
         models e.g. questionnaire, consent, etc.
         */
        for (const channelId of channelIds) {
            await channelManager.createChannel(channelId);
        }
        await generateData();
    });

    after(async () => {
        await restService.shutdown();
        await channelManager.shutdown().catch(console.error);
        await leute.shutdown().catch(console.error);
        await documentModel.shutdown().catch(console.error);
        await connections.shutdown().catch(console.error);

        await closeAndDeleteCurrentInstance();
    });

    it('it should get auth token', async () => {
        const response = await agent.post(AUTH_URL).send({password: REST_PASSWORD});
        expect(response.status).to.be.equal(200);
        signedAccessToken = response.body.accessToken;
    });

    it('it should fail a request without token', async () => {
        // http://localhost:9001/api/v1/channels/export
        const response = await agent.get(CHANNELS_EXPORT_URL);
        expect(response.status).to.be.equal(401);
    });

    it('it should return all questionnaireResponse', async () => {
        // http://localhost:9001/api/v1/channels/export?channelId=questionnaireResponse
        const response = await agent
            .get(CHANNELS_EXPORT_URL)
            .set('Authorization', signedAccessToken)
            .query({channelId: 'questionnaireResponse'});
        expect(response.body.length).to.be.equal(howMany);
        for (const responseItem of response.body) {
            expect(responseItem.fromChannel).to.be.equal('questionnaireResponse');
        }
    });

    it('it should return all questionnaire entries since today', async () => {
        // http://localhost:9001/api/v1/channels/export?channelId=questionnaireResponse&from=20201206
        const FullDate = new Date();
        const from = `${FullDate.getFullYear()}${(FullDate.getMonth() + 1)
            .toString(10)
            .padStart(2, '0')}${FullDate.getDate().toString(10).padStart(2, '0')}`;
        const response = await agent
            .get(CHANNELS_EXPORT_URL)
            .set('Authorization', signedAccessToken)
            .query({from, channelId: 'questionnaireResponse'});
        expect(response.status).to.be.equal(200);
        expect(response.body.length).to.be.equal(howMany);
        for (const responseItem of response.body) {
            expect(responseItem.fromChannel).to.be.equal('questionnaireResponse');
        }
    });

    it('it should return all consents', async () => {
        // http://localhost:9001/api/v1/channels/export?channelId=consentFile
        const response = await agent
            .get(CHANNELS_EXPORT_URL)
            .set('Authorization', signedAccessToken)
            .query({channelId: 'consent'});
        expect(response.status).to.be.equal(200);
        expect(response.body.length).to.be.equal(1);
        for (const responseItem of response.body) {
            expect(responseItem.fromChannel).to.be.equal('consent');
        }
    });

    it('it should return all bodyTemperatures', async () => {
        // http://localhost:9001/api/v1/channels/export?channelId=bodyTemperature
        const response = await agent
            .get(CHANNELS_EXPORT_URL)
            .set('Authorization', signedAccessToken)
            .query({channelId: 'bodyTemperature'});
        expect(response.status).to.be.equal(200);
        expect(response.body.length).to.be.equal(howMany);
        for (const responseItem of response.body) {
            expect(responseItem.fromChannel).to.be.equal('bodyTemperature');
        }
    });

    it('it should return all diaries', async () => {
        // http://localhost:9001/api/v1/channels/export?channelId=diary
        const response = await agent
            .get(CHANNELS_EXPORT_URL)
            .set('Authorization', signedAccessToken)
            .query({channelId: 'diary'});
        expect(response.status).to.be.equal(200);
        expect(response.body.length).to.be.equal(howMany);
        for (const responseItem of response.body) {
            expect(responseItem.fromChannel).to.be.equal('diary');
        }
    });

    it('it should return 404 for requesting a not existing channelId', async () => {
        // http://localhost:9001/api/v1/channels/export?channelId=NOTEXISTING
        const response = await agent
            .get(CHANNELS_EXPORT_URL)
            .set('Authorization', signedAccessToken)
            .query({channelId: 'NOTEXISTING'});
        expect(response.status).to.be.equal(404);
    });

    it('it should return 400 for a bad formatted from field', async () => {
        // http://localhost:9001/api/v1/channels/export?count=10&from=20200716
        const response = await agent
            .get(CHANNELS_EXPORT_URL)
            .set('Authorization', signedAccessToken)
            .query({from: '2020 0716'});
        expect(response.status).to.be.equal(400);
    });

    it('it should return the saved document', async () => {
        if (expectedDocument === undefined) {
            throw new Error('Error: the expected document could not be saved.');
        }
        const resourceString = Buffer.from(encodeURI(JSON.stringify(expectedDocument))).toString(
            'base64'
        );

        // http://localhost:9001/api/v1/document/{document.dataHash}
        const response = await agent
            .get(`${DOCUMENT_URL}/${resourceString}`)
            .set('Authorization', signedAccessToken);
        expect(response.header['content-type']).to.be.equal(expectedDocument.mimeType);
        expect(response.header['content-disposition']).to.be.equal(
            `attachment;filename=${expectedDocument.documentName}`
        );
        const documentAB = await readBlobAsArrayBuffer(expectedDocument.document);
        expect(parseInt(response.header['content-length'])).to.be.equal(documentAB.byteLength);
        expect(response.status).to.be.equal(200);
    });

    it('it should return 404 if the document does not exist', async () => {
        const document = {
            $type$: 'DocumentInfo_1_1_0',
            mimeType: AcceptedMimeType.PDF,
            documentName: 'OneArtemis$TestPDF',
            // fake blob hash
            document: 'd59478636e836a8a9886101026551afa6abd1b4c87b1f4e90c8c285746009bf6'
        };
        const resourceString = Buffer.from(encodeURI(JSON.stringify(document))).toString('base64');

        // http://localhost:9001/api/v1/document/{document.dataHash}
        const response = await agent
            .get(`${DOCUMENT_URL}/${resourceString}`)
            .set('Authorization', signedAccessToken);

        expect(response.status).to.be.equal(404);
    });

    it('it should return expected errors for a bad document requests', async () => {
        // no hash given
        const resNoHash = await agent
            .get(`${DOCUMENT_URL}`)
            .set('Authorization', signedAccessToken);
        expect(resNoHash.status).to.be.equal(500);
        expect(resNoHash.error).to.not.be.false;
        if (resNoHash.error === false) {
            throw new Error('false');
        }
        expect(JSON.parse(resNoHash.error.text).error.code).to.equal('DC-E2');

        // fake blob hash
        const resourceString = 'd59478636e836a8a9886101026551afa6abd1b4c87b1f4e90c8c285746009bf6';
        // http://localhost:9001/api/v1/document/{document.dataHash}
        const resFakeHash = await agent
            .get(`${DOCUMENT_URL}/${resourceString}`)
            .set('Authorization', signedAccessToken);

        expect(resFakeHash.status).to.be.equal(400);
    });

    it('it should return health information.', async () => {
        // http://localhost:9001/api/v1/health
        const response = await agent.get(HEALTH_URL).set('Authorization', signedAccessToken);
        expect(response.status).to.be.equal(200);
        expect(response.body.hasOwnProperty('uptime')).to.be.true;
    });

    it('it should return all channel entries', async () => {
        // http://localhost:9001/api/v1/channels/export
        const response = await agent
            .get(CHANNELS_EXPORT_URL)
            .set('Authorization', signedAccessToken);
        expect(response.status).to.be.equal(200);
        // because the questionnaires are now outside the channelIds
        // +1 because of the generated document
        const expectedData = howMany * (channelIds.length - 1) + 2;

        expect(response.body.length).to.be.equal(expectedData);
    });
});

async function generateData() {
    const dataToBeGenerated = [];
    // create howMany randoms strings beforehand
    let randomStrings = [];
    for (let i = 0; i < howMany; i++) {
        randomStrings.push(createRandomString());
    }
    randomStrings = await Promise.all(randomStrings);

    const file = buildTestFile();

    const blobDescriptor = await storeFileWithBlobDescriptor(file);

    const consent: Consent = {
        $type$: 'Consent_1_1_0',
        fileReference: blobDescriptor.hash,
        isoStringDate: new Date().toISOString(),
        status: 'given'
    };

    // signing
    const consentResult = await storeUnversionedObject(consent);
    const signedConsent = await sign(consentResult.hash);

    // @ts-ignore writeConsent is only called after the channelManger is set
    dataToBeGenerated.push(
        channelManager.postToChannel(ConsentModel.channelId, signedConsent.obj, undefined)
    );

    for (let i = 0; i < howMany; i++) {
        dataToBeGenerated.push(
            channelManager.postToChannel('bodyTemperature', {
                $type$: 'BodyTemperature',
                temperature: Math.random()
            }),
            channelManager.postToChannel('diary', {
                $type$: 'DiaryEntry',
                entry: randomStrings[i]
            }),
            channelManager.postToChannel('questionnaireResponse', {
                $type$: 'QuestionnaireResponses',
                name: randomStrings[i],
                type: randomStrings[i],
                response: [
                    {
                        resourceType: 'QuestionnaireResponse',
                        questionnaire: 'http://uk-erlangen.de/freeda/questionnaire/I_de',
                        status: 'completed',
                        item: [
                            {linkId: 'dateTestOfInf', answer: [{valueDate: '2020-15-07T00:10'}]},
                            {
                                linkId: 'howTestOfInf',
                                answer: [
                                    {
                                        valueCoding: {
                                            system: 'http://uk-erlangen.de/freeda/valueCoding/NasopharyngealBlood_de',
                                            version: '1.0',
                                            code: '1'
                                        }
                                    }
                                ]
                            },
                            {
                                linkId: 'cuInfYNU',
                                answer: [
                                    {
                                        valueCoding: {
                                            system: 'http://uk-erlangen.de/freeda/valueCoding/NasopharyngealBlood_de',
                                            version: '1.0',
                                            code: '1'
                                        }
                                    }
                                ]
                            }
                        ]
                    }
                ]
            })
        );
    }

    expectedDocument = await generateTestDocument();

    return await Promise.all(dataToBeGenerated);
}

/**
 * Generates a test document to be queried in the Rest API
 */
async function generateTestDocument(): Promise<DocumentInfo_1_1_0 | DocumentInfo> {
    function str2ab(str: string): ArrayBuffer {
        const buf = new ArrayBuffer(str.length * 2);
        const bufView = new Uint16Array(buf);
        for (let i = 0, strLen = str.length; i < strLen; i++) {
            bufView[i] = str.charCodeAt(i);
        }
        return buf;
    }

    // Add the test document
    await documentModel.addDocument(
        str2ab('some file content'),
        AcceptedMimeType.PDF,
        'OneArtemis$TestPDF'
    );

    const documents = await documentModel.documents();

    if (documents.length === 0) {
        throw new Error('Error: Could not find the persisted document.');
    }

    return documents[0].data;
}
