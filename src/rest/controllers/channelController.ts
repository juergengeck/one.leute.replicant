import type {Express, Request, Response} from 'express';
import {OEvent} from 'one.models/lib/misc/OEvent';
import {createError} from '../errors';
import {initChannelUtils, retrieveObjectsFromChannelRegistry} from '../utils/channelUtils';
import type {DocumentController} from './documentController';
import {mainUrl} from '../server';

/**
 * This class handles the channels, which are used to facilitate most data exports.
 *
 * The export query allows filtering for a start date and specific channel instead of all.
 *
 * Sub-Routes can be assigned in the constructor.
 */
export class ChannelController {
    public router: Express;

    // Oldest date ist the start of time 1970 :D
    private defaultTimestamp = 0;

    constructor(router: Express, documentController: DocumentController) {
        this.router = router;
        // The channel is the main endpoint for data exports.
        // To export binary files like documents some information from the documentController are needed.
        initChannelUtils(documentController);

        this.export = this.export.bind(this);

        this.router.use(mainUrl + '/channels', this.export);
        this.router.get(mainUrl + 'channels/export', this.export);
    }

    /**
     * Possible options for the request query are
     * * from: The date since when the user is interested in the data.
     * * channelId: The specific channel a user is interested in.
     * @param req
     * @param res
     */
    async export(req: Request, res: Response) {
        console.log('channel export', req.url);
        const {from, channelId} = req.query;

        // create a new onCancel event on every request - pass it to the iterator
        const onCancel = new OEvent<() => void>();

        // listen for close event
        req.on('close', function (_: Error) {
            onCancel.emit();
        });

        let fromTimestamp: number | null = this.defaultTimestamp;
        if (from !== undefined) {
            // from is a number probably because of osprey magic
            const fromString = '' + from;

            if (fromString.length !== 8) {
                return res
                    .writeHead(400)
                    .end('The from field must be in the format YYYYMMDD 20201228');
            }

            // from format YYYYMMDD
            // e.g.        20201028
            const year = parseInt(fromString.slice(0, 4));
            let month = parseInt(fromString.slice(4, 6)) - 1;
            const day = parseInt(fromString.slice(6, 8));
            const date = new Date(Date.UTC(year, month, day));
            fromTimestamp = date.valueOf();
        }
        let firstIteration = true;

        try {
            for await (const channelEntryRestResponse of retrieveObjectsFromChannelRegistry(
                fromTimestamp,
                onCancel,
                channelId as string
            )) {
                if (firstIteration) {
                    res.writeHead(200, {
                        'Content-Type': 'application/json'
                    });
                    res.write('[');
                    res.write(JSON.stringify(channelEntryRestResponse));
                    firstIteration = false;
                } else {
                    res.write(',');
                    res.write(JSON.stringify(channelEntryRestResponse));
                }
            }
            return res.end(']');
        } catch (e) {
            try {
                return res.writeHead(404).end(e.message);
            } catch (ignore) {
                return res.writeHead(500).end(createError('CC-E1'));
            }
        }
    }
}
