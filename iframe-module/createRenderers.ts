import * as THREE from 'three';
import { CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';

/**
 * Sets up both renderers and appends their DOM elements.
 *
 * @param webglContainer  - element to append the WebGLRenderer canvas to  (e.g. document.querySelector('#webgl'))
 * @param cssContainer    - element to append the CSS3DRenderer div to      (e.g. document.querySelector('#css'))
 * @param camera          - the shared PerspectiveCamera
 * @param scene           - the WebGL scene
 * @param cssScene        - the CSS3D scene
 */
export function createRenderers(
    webglContainer: HTMLElement,
    cssContainer: HTMLElement,
    camera: THREE.PerspectiveCamera,
    scene: THREE.Scene,
    cssScene: THREE.Scene
) {
    // --- WebGL renderer ---
    const webgl = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
    });

    // @ts-ignore — outputEncoding exists in Three r150 and below
    webgl.outputEncoding = THREE.sRGBEncoding;
    webgl.setSize(window.innerWidth, window.innerHeight);
    webgl.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    webgl.setClearColor(0x000000, 0.0);

    webgl.domElement.style.position = 'absolute';
    webgl.domElement.style.zIndex   = '1';
    webgl.domElement.style.top      = '0px';
    webglContainer.appendChild(webgl.domElement);

    // --- CSS3D renderer ---
    const css = new CSS3DRenderer();
    css.setSize(window.innerWidth, window.innerHeight);
    css.domElement.style.position = 'absolute';
    css.domElement.style.top      = '0px';
    cssContainer.appendChild(css.domElement);

    // --- Resize handler ---
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();

        webgl.setSize(window.innerWidth, window.innerHeight);
        webgl.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        css.setSize(window.innerWidth, window.innerHeight);
    });

    /** Call this every frame inside your requestAnimationFrame loop */
    function render() {
        camera.updateProjectionMatrix();
        webgl.render(scene, camera);
        css.render(cssScene, camera);
    }

    return { webgl, css, render };
}
