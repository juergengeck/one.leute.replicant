import type {Express, Request, Response} from 'express';
import {OEvent} from '@refinio/one.models/lib/misc/OEvent.js';
import ChannelManager from '@refinio/one.models/lib/models/ChannelManager.js';
import {createError} from '../errors.js';
import type {DocumentController} from './documentController.js';
import {loadChannelEntryAndConvertToChannelEntryRestResponse} from '../utils/channelUtils.js';
/**
 * This class handles the channels, which are used to facilitate most data exports.
 *
 * The export query allows filtering for a start date and specific channel instead of all.
 *
 * Sub-Routes can be assigned in the constructor.
 */
export class ChannelController {
    public router: Express;

    private channelManager: ChannelManager;
    private documentController: DocumentController;

    constructor(router: Express, documentController: DocumentController, channelManager: ChannelManager, urlPrefix: string) {
        this.router = router;
        this.documentController = documentController;
        this.channelManager = channelManager;

        this.export = this.export.bind(this);

        this.router.use(urlPrefix + '/channels', this.export);
        this.router.get(urlPrefix + '/channels/export', this.export);
    }

    /**
     * Possible options for the request query are
     * * from: The date since when the user is interested in the data.
     * * channelId: The specific channel a user is interested in.
     * @param req.query.from: The date since when the user is interested in the data.
     * format YYYYMMDD
     * e.g.   20201028
     * @param req.query.channelId: The specific channel a user is interested in.
     * @param res
     */
    async export(req: Request, res: Response): Promise<unknown> {
        const {from, channelId} = req.query;

        // create a new onCancel event on every request - pass it to the iterator
        const onCancel = new OEvent<() => void>();

        // listen for close event
        req.on('close', function (_: Error) {
            onCancel.emit();
        });

        let date: Date | undefined = undefined;

        if (from !== undefined) {
            // from is a number probably because of osprey magic
            // eslint-disable-next-line @typescript-eslint/restrict-template-expressions
            const fromString = `${from}`;

            if (fromString.length !== 8) {
                return res
                    .writeHead(400)
                    .end('The from field must be in the format YYYYMMDD 20201228');
            }

            const year = parseInt(fromString.slice(0, 4), 10);
            const month = parseInt(fromString.slice(4, 6), 10) - 1;
            const day = parseInt(fromString.slice(6, 8), 10);
            date = new Date(Date.UTC(year, month, day));
        }

        const infos = await this.channelManager.getMatchingChannelInfos({channelId: channelId as string});
        if(infos.length === 0) {
            return res.writeHead(404).end('Channel does not exist!');
        }

        try {
            let firstIteration = true;

            for await (const channelEntryRestResponse of this.channelManager.objectIterator({
                from: date,
                channelId: channelId as string
            })) {
                if (firstIteration) {
                    res.writeHead(200, {
                        'Content-Type': 'application/json'
                    });
                    res.write('[');
                    res.write(JSON.stringify(await loadChannelEntryAndConvertToChannelEntryRestResponse(channelEntryRestResponse, this.documentController)));
                    firstIteration = false;
                } else {
                    res.write(',');
                    res.write(JSON.stringify(await loadChannelEntryAndConvertToChannelEntryRestResponse(channelEntryRestResponse, this.documentController)));
                }
            }

            return res.end(']');
        } catch (e) {
            try {
                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                // @ts-ignore
                return res.writeHead(404).end(e.message);
            } catch (ignore) {
                return res.writeHead(500).end(createError('CC-E1'));
            }
        }
    }
}
