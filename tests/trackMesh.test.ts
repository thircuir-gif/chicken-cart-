// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildTrackMesh } from '../src/render/trackMesh';
import { buildBarnyard } from '../src/sim/tracks/barnyard';
import { TrackPath } from '../src/sim/trackPath';

describe('track ground mesh', () => {
  it('stays under the road on hilly tracks, even where the road dips below zero', () => {
    const def = buildBarnyard(), path = new TrackPath(def);
    const group = buildTrackMesh(def, path);
    let ground: THREE.Mesh | null = null;
    group.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry instanceof THREE.PlaneGeometry) ground = o; });
    expect(ground).not.toBeNull();
    const pos = (ground as unknown as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
    let worst = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const pr = path.project({ x: pos.getX(i), y: 0, z: pos.getZ(i) });
      if (pr.onRoad && !path.hasWall(pr.t)) worst = Math.max(worst, pos.getY(i) - pr.groundY);
    }
    expect(worst).toBeLessThan(-3);
  });
});
