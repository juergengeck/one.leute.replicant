import http from 'http';
import {loadOrCreateDefaultConfig} from '../config';
import {getTasks, addTask} from './controller';

let myServer: http.Server;

async function main() {
    const config = await loadOrCreateDefaultConfig('config.json');

    myServer = http.createServer((req, res) => {
        console.log('req', req.url);
        // get tasks
        if (req.method == 'GET' && req.url == '/api/v1/channels') {
            return getTasks(req, res);
        }

        // Creating a task
        else if (req.method == 'POST' && req.url == '/api/v1/auth/login') {
            console.log('here');
            return addTask(req, res);
        } else {
            res.writeHead(404);
            res.write('Page not found.');
            res.end();
        }
    });

    process.on('SIGINT', () => {
        console.log(`REST Server: Shutting down on port ${config.restPort}`);
        myServer.close();
        process.exit();
    });

    myServer.listen(config.restPort, () => {
        console.log(`REST Server: Running on port ${config.restPort}`);
    });
}

main();
