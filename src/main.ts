import { GAME_TITLE } from './meta';

document.title = GAME_TITLE;
const root = document.getElementById('app')!;
const params = new URLSearchParams(location.search);

if (params.get('debug') === 'race') {
  import('./dev/debugRace').then((m) => m.startDebugRace(root, params));
} else if (params.get('view')) {
  import('./dev/viewer').then((m) => m.startViewer(root, params.get('view')!));
} else {
  import('./dev/debugRace').then((m) => m.startDebugRace(root, params));
}
