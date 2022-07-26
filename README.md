# one.leute.replicant

## Getting started

* have a node.js LTS version 16
* `npm install`

* Then you need to call `npm run init-dev` 
to copy the development configuration.

* `config.json` contains the replicant config e.g.
Port, password commServerUrl etc.

* `npm run start` to start the replicant

## Testing with a clean replicant
To test locally with a clean replicant, 
first you need to delete a few files and folders,
if they are present in the project root folder:
* `OneDB/`
* `leute.id.json` 
* `leute_secret.id.json`

Next start the application with ``npm run start``
Then you need to copy the generated ``leute.id.json`` 
into the public folder of your `one.leute repo you want to test with.`
e.g. ``cp leute.id.json ../one.leute/public``.
