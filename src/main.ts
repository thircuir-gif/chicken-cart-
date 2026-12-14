import * as THREE from 'three';
import { GAME_TITLE } from './meta';

document.title = GAME_TITLE;
const root = document.getElementById('app')!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0xf6d9a6);
root.appendChild(renderer.domElement);
renderer.render(new THREE.Scene(), new THREE.PerspectiveCamera());
