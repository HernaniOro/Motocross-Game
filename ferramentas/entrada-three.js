import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';

// O namespace de um módulo é imutável; o gancho do renderizador em testes/suporte/jogo.js precisa trocar WebGLRenderer.
window.THREE = Object.assign({}, T, { GLTFLoader, KTX2Loader });
