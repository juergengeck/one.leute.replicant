import type {Express, Request, Response} from 'express';
import {
    ExtractedChumInformation,
    retrieveChumInformation,
    retrieveConnectionsNumber
} from '../utils/healthUtils';
import {createError} from '../errors';
import type {ConnectionsModel} from 'one.models/lib/models';
import {createMessageBus} from '@refinio/one.core/lib/message-bus';
import {mainUrl} from '../server';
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

    constructor(router: Express, connectionsModel: ConnectionsModel, serverUpTime: Date) {
        this.router = router;
        this.connectionsModel = connectionsModel;
        this.serverUpTime = serverUpTime;

        this.getHealth = this.getHealth.bind(this);

        this.router.get(mainUrl + '/health', this.getHealth);
    }

    getUptime() {
        const currentDate = new Date();
        const years = currentDate.getFullYear() - this.serverUpTime.getFullYear();
        const months = currentDate.getMonth() - this.serverUpTime.getMonth();
        const days = currentDate.getDay() - this.serverUpTime.getDay();
        const hours = currentDate.getHours() - this.serverUpTime.getHours();
        const minutes = currentDate.getMinutes() - this.serverUpTime.getMinutes();
        const seconds = currentDate.getSeconds() - this.serverUpTime.getSeconds();

        return `${years} years, ${months} months, ${days} days, ${hours} hours, ${minutes} minutes, ${seconds} seconds`;
    }

    // Returns some server statistics like ongoing connections, update etc. see HealthResponse
    async getHealth(req: Request, res: Response) {
        console.log('health getHealth', req.url);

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
