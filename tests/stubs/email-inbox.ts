import { FakeLettermint } from './fake-lettermint';

const port = process.argv.at(2);

const { url } = await FakeLettermint.start(Number(port));

console.log(`Mail of the local website is shown at ${url}, and goes nowhere.`);
