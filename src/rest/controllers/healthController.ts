import {intervalToDuration} from 'date-fns';
import type {Express, Request, Response} from 'express';

import {createMessageBus} from '@refinio/one.core/lib/message-bus.js';
import type ConnectionsModel from '@refinio/one.models/lib/models/ConnectionsModel.js';

import {
    type ExtractedChumInformation,
    retrieveChumInformation,
    retrieveConnectionsNumber
} from '../utils/healthUtils.js';
import {createError} from '../errors.js';

export const MessageBus = createMessageBus('HealthController');

type HealthResponse = {
    healthReportGeneratedDate: Date; // when the health report was generated
    uptime: string; // uptime server time
    communicationServerStatus: 'online' | 'offline'; // status of the communication server between two instances
    connections: number; // total of connections
    activeConnections: number; // total of active connections
    inactiveConnections: number; // total of inactive connections
    connectionsStats: ExtractedChumInformation[]; // detailed information about each connection
};

/**
 * This class is the replicants server health endpoint.
 * It returns the HealthResponse including statistics like ongoing connections and server uptime etc.
 *
 * Sub-Routes can be assigned in the constructor.
 */
export class HealthController {
    public router: Express;

    private connectionsModel: ConnectionsModel;
    private readonly serverUpTime: Date;

    constructor(router: Express, connectionsModel: ConnectionsModel, serverUpTime: Date, urlPrefix: string) {
        this.router = router;
        this.connectionsModel = connectionsModel;
        this.serverUpTime = serverUpTime;

        this.getHealth = this.getHealth.bind(this);

        this.router.get(urlPrefix + '/health', this.getHealth);
    }

    getUptime() {
        const {days, hours, minutes, months, seconds, years} = intervalToDuration({
            start: this.serverUpTime,
            end: new Date()
        });

        return `${years} years, ${months} months, ${days} days, ${hours} hours, ${minutes} minutes, ${seconds} seconds`;
    }

    // Returns some server statistics like ongoing connections, update etc. see HealthResponse
    async getHealth(_req: Request, res: Response) {
        try {
            const extractedChumInfo = await retrieveChumInformation(
                this.connectionsModel.connectionsInfo()
            );
            const connectionsCount = await retrieveConnectionsNumber(
                this.connectionsModel.connectionsInfo()
            );

            const responseObject: HealthResponse = {
                healthReportGeneratedDate: new Date(),
                uptime: this.getUptime(),
                communicationServerStatus: this.connectionsModel.onlineState ? 'online' : 'offline',
                connections: connectionsCount.active + connectionsCount.inactive,
                activeConnections: connectionsCount.active,
                inactiveConnections: connectionsCount.inactive,
                connectionsStats: extractedChumInfo
            };

            return res.json(responseObject);
        } catch (e) {
            MessageBus.send('error', e);
            return res.status(500).json({error: createError('HC-E1')});
        }
    }
}
