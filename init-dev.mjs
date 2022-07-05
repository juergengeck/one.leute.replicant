import { copyFileSync } from 'fs';

const sourceConfigFolder = 'DevelopmentConfiguration'
const targetConfigFolder = './'
const config = 'config.json'

copyFileSync(`${sourceConfigFolder}/${config}`,`${targetConfigFolder}/${config}`)
console.log(`Copied ${sourceConfigFolder}/${config} to ${targetConfigFolder}/${config}`)
