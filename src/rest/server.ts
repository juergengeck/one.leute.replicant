import http from 'http';
import {loadOrCreateDefaultConfig} from '../config';

let myServer: http.Server;

async function main() {
    const config = await loadOrCreateDefaultConfig('config.json');

    myServer = http.createServer((req, res) => {
        res.write('Hello World!');
        res.end();
    });

    process.on('SIGINT', () => {
        console.log(`REST Server: Shutting down on port ${config.restPort}`);
        myServer.close();
    });

    myServer.listen(config.restPort, () => {
        console.log(`REST Server: Running on port ${config.restPort}`);
    });
}

main();
