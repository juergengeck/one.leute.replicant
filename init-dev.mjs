import { copyFileSync } from 'fs';

const sourceConfigFolder = 'DevelopmentConfiguration'
const targetConfigFolder = './'
const config = 'config.json'
const leuteId = 'leute.id.json'
const leuteSecret = 'leute_secret.id.json'

copyFileSync(`${sourceConfigFolder}/${config}`,`${targetConfigFolder}/${config}`)
console.log(`Copied ${sourceConfigFolder}/${config} to ${targetConfigFolder}/${config}`)

copyFileSync(`${sourceConfigFolder}/${leuteId}`,`${targetConfigFolder}/${leuteId}`)
console.log(`Copied ${sourceConfigFolder}/${leuteId} to ${targetConfigFolder}/${leuteId}`)

copyFileSync(`${sourceConfigFolder}/${leuteSecret}`,`${targetConfigFolder}/${leuteSecret}`)
console.log(`Copied ${sourceConfigFolder}/${leuteSecret} to ${targetConfigFolder}/${leuteSecret}`)
