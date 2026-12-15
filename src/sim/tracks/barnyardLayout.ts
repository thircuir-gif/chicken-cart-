import { TrackBuilder } from './builder';

/** Loft height inside the barn, and the lanes' half-spacing (ground lane and loft lane side by side). */
export const LOFT_Y = 300;
export const LANE_GAP = 450;
export const BARN_FLAT = 1300;
export const BARN_RAMP = 1500;
const HOME_REST = 300;

/**
 * Barnyard Run centre line: start rise, into the barn (ground lane, ramp, loft hairpin, loft lane),
 * out of the loft door onto the hay pile, round the pig pen, over the tractor lane, the hills,
 * down the rolling field lane and home past the farmhouse.
 */
export function barnyardBuilder(): TrackBuilder {
  return new TrackBuilder({ x: 0, y: 0, z: 0 }, 0)
    .straight(1420).mark('hump1').straight(450, 120).straight(450, -120).straight(300)
    .right(900, 90).straight(500).mark('barnIn')
    .setRigid(true)
    .straight(BARN_FLAT).mark('rampStart').straight(BARN_RAMP, LOFT_Y).mark('rampTop')
    .left(LANE_GAP, 180).mark('loftLane').straight(BARN_FLAT + BARN_RAMP).mark('loftDoor')
    .straight(1200, -LOFT_Y).mark('hayEnd')
    .setRigid(false)
    .straight(600).right(800, 90)
    .straight(800).mark('pen').left(1050, 180).mark('penEnd')
    .straight(900).mark('crossing').straight(500)
    .straight(500, 160).mark('crest2').straight(500, -160).straight(200)
    .straight(700, 220).mark('jump').straight(1000, -220).mark('landing').straight(300)
    .left(1600, 35).mark('field').straight(900, 90).straight(900, -90)
    .right(1600, 70).straight(900, 130).straight(900, -130)
    .left(1600, 35).mark('fieldEnd')
    .left(900, 90).straight(1500)
    .left(900, 90).mark('home').straight(700).straight(500, 100).mark('hump0').straight(500, -100)
    .right(1100, 35).mark('farmhouse').straight(400).left(1100, 70).straight(400).right(1100, 35)
    .straight(HOME_REST);
}
