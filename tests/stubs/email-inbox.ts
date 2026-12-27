import { FakeLettermint } from './fake-lettermint';

const PORT = 3102;

const { url } = await FakeLettermint.start(PORT);

console.log(`Mail of the local website is shown at ${url}, and goes nowhere.`);
