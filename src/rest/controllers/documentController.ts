import type {Express, Request, Response} from 'express';
import {join} from 'path';
import {getInstanceIdHash} from '@refinio/one.core/lib/instance.js';
import {existsSync} from 'fs';
import {createError} from '../errors.js';
import type {DocumentInfo_1_1_0} from '@refinio/one.models/lib/recipes/DocumentRecipes/DocumentRecipes_1_1_0.js';
import {AcceptedMimeType} from '@refinio/one.models/lib/recipes/DocumentRecipes/DocumentRecipes_1_1_0.js';
import type {DocumentInfo} from '@refinio/one.models/lib/recipes/DocumentRecipes/DocumentRecipes_1_0_0.js';
import type {SHA256Hash} from '@refinio/one.core/lib/util/type-checks.js';
import type {BLOB} from '@refinio/one.core/lib/recipes.js';

export type RestDocumentInfoResponse = {
    $type$: 'DocumentInfo_1_1_0';
    mimeType: string;
    documentName: string;
    document: SHA256Hash<BLOB>;
    url: string;
};

/**
 * This class handles the documents which are a special case because we export binary data.
 *
 * * transformToRestDocumentInfoResponse: Is used by the channelController to let a user know which documents are available.
 * * getDocument: Returns the document
 *
 * Sub-Routes can be assigned in the constructor.
 */
export class DocumentController {
    public router: Express;

    private readonly hostName: string;
    private readonly urlPrefix: string;
    private readonly documentUrlPrefix: string;
    private readonly oneDir: string;

    constructor(
        router: Express,
        hostName: string,
        urlPrefix: string,
        documentUrlPrefix: string,
        oneDir: string
    ) {
        this.router = router;
        this.hostName = hostName;
        this.urlPrefix = urlPrefix;
        this.documentUrlPrefix = documentUrlPrefix;
        this.oneDir = oneDir;
        this.createDocumentBlobUrl = this.createDocumentBlobUrl.bind(this);
        this.getDocument = this.getDocument.bind(this);

        this.router.use(urlPrefix + documentUrlPrefix, this.getDocument);
        this.router.get(urlPrefix + documentUrlPrefix + '/{resourceString}', this.getDocument);
    }

    getDocument(req: Request, res: Response) {
        const instanceIdHash = getInstanceIdHash();

        if (!instanceIdHash) {
            res.status(500).json({error: createError('DC-E1')});
            return;
        }

        try {
            const resourceString = req.url.split('/')[1];

            if (!resourceString) {
                res.status(500).json({error: createError('DC-E2')});
                return;
            }

            const document = JSON.parse(
                decodeURI(Buffer.from(resourceString, 'base64').toString('ascii'))
            );

            const pathToDocument = join(
                process.cwd(),
                this.oneDir,
                instanceIdHash,
                'objects',
                document.document
            );

            /** check if the blob exists **/
            if (!existsSync(pathToDocument)) {
                res.status(404).json({error: createError('DC-E3')});
                return;
            }

            /** send the blob with the corresponding headers **/
            res.sendFile(pathToDocument, {
                headers: {
                    'Content-Type': document.mimeType,
                    'Content-disposition': 'attachment;filename=' + document.documentName
                }
            });
        } catch (e) {
            /** if {@link JSON.parse} returns an error **/
            if (e instanceof SyntaxError) {
                res.status(400).json({error: createError('DC-E4')});
                return;
            }

            /** unknown internal error **/
            res.status(500).json({error: createError('DC-E5')});
        }
    }

    /**
     * This function will create the document blob url
     * @param doc
     */
    createDocumentBlobUrl(doc: DocumentInfo_1_1_0): string {
        return `https://${this.hostName}${this.urlPrefix}${this.documentUrlPrefix}/${Buffer.from(
            encodeURI(JSON.stringify(doc))
        ).toString('base64')}`;
    }

    /**
     * This function transforms from a ONE DocumentInfo to the required REST response
     * It will add the URL field and it will transform {@link DocumentInfo} to {@link DocumentInfo_1_1_0}
     * @param document
     */
    transformToRestDocumentInfoResponse(
        document: DocumentInfo_1_1_0 | DocumentInfo
    ): RestDocumentInfoResponse {
        if (document.$type$ === 'DocumentInfo') {
            /** if it is a {@link DocumentInfo} type, transformed it to {@link DocumentInfo_1_1_0}
             *  Also note that every DocumentInfo object was a pdf back in the days
             */
            const transformedDocument: DocumentInfo_1_1_0 = {
                $type$: 'DocumentInfo_1_1_0',
                documentName: 'unnamed document file',
                mimeType: AcceptedMimeType.PDF,
                document: document.document
            };
            return {
                ...transformedDocument,
                url: this.createDocumentBlobUrl(transformedDocument)
            };
        } else if (document.$type$ === 'DocumentInfo_1_1_0') {
            return {
                ...document,
                url: this.createDocumentBlobUrl(document)
            };
        }

        throw createError('CU-T1', {document});
    }
}
