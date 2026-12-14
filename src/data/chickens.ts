import type { StringKey } from '../i18n/strings';

export type Stats = { speed: number; accel: number; handling: number; weight: number };
export type ChickenId = 'henrietta' | 'rooster' | 'fluffy' | 'speckles' | 'fred' | 'duchess';
export type CartKind = 'wheelbarrow' | 'soapbox' | 'seedTin' | 'eggCrate' | 'wateringCan' | 'milkChurn';
export type ChickenDef = {
  id: ChickenId;
  nameKey: StringKey;
  bioKey: StringKey;
  cartKey: StringKey;
  cart: CartKind;
  stats: Stats;
  colors: { body: number; comb: number; cart: number; accent: number };
  look: { fluffy?: boolean; bald?: boolean; big?: boolean; speckled?: boolean; tail?: boolean; rosette?: boolean };
};

export const CHICKENS: ChickenDef[] = [
  { id: 'henrietta', nameKey: 'chickenHenrietta', bioKey: 'bioHenrietta', cartKey: 'cartWheelbarrow', cart: 'wheelbarrow',
    stats: { speed: 5, accel: 3, handling: 3, weight: 3 },
    colors: { body: 0xb5652f, comb: 0xd8322b, cart: 0x7f8c8d, accent: 0xa0522d }, look: {} },
  { id: 'rooster', nameKey: 'chickenRooster', bioKey: 'bioRooster', cartKey: 'cartSoapbox', cart: 'soapbox',
    stats: { speed: 4, accel: 2, handling: 2, weight: 5 },
    colors: { body: 0xe8a23a, comb: 0xe02a20, cart: 0xd63a2a, accent: 0x1f6f4a }, look: { big: true, tail: true } },
  { id: 'fluffy', nameKey: 'chickenFluffy', bioKey: 'bioFluffy', cartKey: 'cartSeedTin', cart: 'seedTin',
    stats: { speed: 3, accel: 3, handling: 5, weight: 2 },
    colors: { body: 0xf7f3ea, comb: 0x6b3a5a, cart: 0x3d7bbf, accent: 0xf2c84b }, look: { fluffy: true } },
  { id: 'speckles', nameKey: 'chickenSpeckles', bioKey: 'bioSpeckles', cartKey: 'cartEggCrate', cart: 'eggCrate',
    stats: { speed: 3, accel: 4, handling: 3, weight: 3 },
    colors: { body: 0x4a4a4a, comb: 0xd8322b, cart: 0xc9a46a, accent: 0xf2efe6 }, look: { speckled: true } },
  { id: 'fred', nameKey: 'chickenFred', bioKey: 'bioFred', cartKey: 'cartWateringCan', cart: 'wateringCan',
    stats: { speed: 3, accel: 5, handling: 3, weight: 2 },
    colors: { body: 0xf0b9a0, comb: 0xd8322b, cart: 0x3f9b5a, accent: 0xffffff }, look: { bald: true } },
  { id: 'duchess', nameKey: 'chickenDuchess', bioKey: 'bioDuchess', cartKey: 'cartMilkChurn', cart: 'milkChurn',
    stats: { speed: 4, accel: 3, handling: 4, weight: 1 },
    colors: { body: 0xffffff, comb: 0xe0405a, cart: 0xb8c4cc, accent: 0x2b59c3 }, look: { tail: true, rosette: true } },
];

export function chickenById(id: ChickenId): ChickenDef {
  return CHICKENS.find((c) => c.id === id)!;
}
