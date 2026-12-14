import type { TrackDef } from '../trackDef';
import { buildGarden } from './garden';
import { buildBarnyard } from './barnyard';
import { buildCoop } from './coop';

export const TRACKS: TrackDef[] = [buildGarden(), buildBarnyard(), buildCoop()];
