// The film's places. Everything else that builds a set comes from the engine.
import { places } from '../../engine/set';

export * from '../../engine/set';
export const P = places(['shop', 'ginza', 'gym', 'kobe', 'work', 'dinner', 'hq'], ['ginza', 'kobe', 'hq']);
