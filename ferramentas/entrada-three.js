import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';

// O namespace de um módulo é imutável; os testes e o jogo precisam trocar membros (ex.: o gancho do renderizador).
window.THREE = Object.assign({}, T, { GLTFLoader, KTX2Loader });
