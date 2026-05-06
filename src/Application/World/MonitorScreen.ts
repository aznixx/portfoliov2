import * as THREE from 'three';
import { CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import Application from '../Application';
import Resources from '../Utils/Resources';
import Sizes from '../Utils/Sizes';
import Camera from '../Camera/Camera';
import EventEmitter from '../Utils/EventEmitter';

const SCREEN_SIZE = { w: 3600, h: 2100 };
const IFRAME_PADDING = 20;
const SCALE = 0.35; // 👈 increases internal render resolution (2 = 4K internally)

export default class MonitorScreen extends EventEmitter {
    application: Application;
    scene: THREE.Scene;
    cssScene: THREE.Scene;
    resources: Resources;
    sizes: Sizes;
    screenSize: THREE.Vector2;
    position: THREE.Vector3;
    rotation: THREE.Euler;
    camera: Camera;
    prevInComputer: boolean;
    shouldLeaveMonitor: boolean;
    inComputer: boolean;
    mouseClickInProgress: boolean;
    dimmingPlane: THREE.Mesh;

    constructor() {
        super();
        this.application = new Application();
        this.scene = this.application.scene;
        this.cssScene = this.application.cssScene;
        this.sizes = this.application.sizes;
        this.resources = this.application.resources;
        // Keep screenSize at original — this controls the Three.js monitor frame
        this.screenSize = new THREE.Vector2(SCREEN_SIZE.w, SCREEN_SIZE.h);
        this.camera = this.application.camera;
        this.position = new THREE.Vector3(-320, 6460, 570);
        this.rotation = new THREE.Euler(0 * THREE.MathUtils.DEG2RAD, 0, 0);
        this.mouseClickInProgress = false;
        this.shouldLeaveMonitor = false;

        this.initializeScreenEvents();
        this.createIframe();
        const maxOffset = this.createTextureLayers();
        this.createPerspectiveDimmer(maxOffset);
    }

    initializeScreenEvents() {
        document.addEventListener(
            'mousemove',
            (event) => {
                // @ts-ignore
                const id = event.target.id;
                if (id === 'computer-screen') {
                    // @ts-ignore
                    event.inComputer = true;
                }

                // @ts-ignore
                this.inComputer = event.inComputer;

                if (this.inComputer && !this.prevInComputer) {
                    this.camera.trigger('enterMonitor');
                }

                if (
                    !this.inComputer &&
                    this.prevInComputer &&
                    !this.mouseClickInProgress
                ) {
                    this.camera.trigger('leftMonitor');
                }

                if (
                    !this.inComputer &&
                    this.mouseClickInProgress &&
                    this.prevInComputer
                ) {
                    this.shouldLeaveMonitor = true;
                } else {
                    this.shouldLeaveMonitor = false;
                }

                this.application.mouse.trigger('mousemove', [event]);

                this.prevInComputer = this.inComputer;
            },
            false
        );
        document.addEventListener(
            'mousedown',
            (event) => {
                // @ts-ignore
                this.inComputer = event.inComputer;
                this.application.mouse.trigger('mousedown', [event]);

                this.mouseClickInProgress = true;
                this.prevInComputer = this.inComputer;
            },
            false
        );
        document.addEventListener(
            'mouseup',
            (event) => {
                // @ts-ignore
                this.inComputer = event.inComputer;
                this.application.mouse.trigger('mouseup', [event]);

                if (this.shouldLeaveMonitor) {
                    this.camera.trigger('leftMonitor');
                    this.shouldLeaveMonitor = false;
                }

                this.mouseClickInProgress = false;
                this.prevInComputer = this.inComputer;
            },
            false
        );
    }

    /**
     * Creates the iframe for the computer screen.
     * The iframe renders internally at SCALE * 1920 x SCALE * 1080 (e.g. 4K at SCALE=2)
     * and is then scaled DOWN to fit the 1920x1080 monitor frame — keeping it sharp.
     */
    createIframe() {
        const INTERNAL_W = SCREEN_SIZE.w * SCALE; // e.g. 3840
        const INTERNAL_H = SCREEN_SIZE.h * SCALE; // e.g. 2160
        const TARGET_W = SCREEN_SIZE.w;            // 1920
        const TARGET_H = SCREEN_SIZE.h;            // 1080
        const scaleDown = 1 / SCALE;               // e.g. 0.5

        // Container — sized to the monitor frame (TARGET)
        const container = document.createElement('div');
        container.style.width = TARGET_W + 'px';
        container.style.height = TARGET_H + 'px';
        container.style.overflow = 'hidden';
        container.style.position = 'relative';
        container.style.opacity = '1';
        container.style.background = '#1d2e2f';
        container.style.pointerEvents = 'auto';

        // Scale wrapper — renders at high res, scaled DOWN to fit monitor frame
        const scaleWrapper = document.createElement('div');
        scaleWrapper.style.width = INTERNAL_W + 'px';
        scaleWrapper.style.height = INTERNAL_H + 'px';
        scaleWrapper.style.position = 'absolute';
        scaleWrapper.style.top = '0';
        scaleWrapper.style.left = '0';
        scaleWrapper.style.transform = `scale(${scaleDown})`;
        scaleWrapper.style.transformOrigin = 'top left';

        // Jitter wrapper — handles animation only, no scale transform
        const jitterWrapper = document.createElement('div');
        jitterWrapper.style.width = INTERNAL_W + 'px';
        jitterWrapper.style.height = INTERNAL_H + 'px';
        jitterWrapper.className = 'jitter';

        // Iframe — renders at full internal resolution
        const iframe = document.createElement('iframe');
        iframe.src = 'https://adam-os-six.vercel.app';

        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.has('dev')) {
            iframe.src = 'http://localhost:5173/';
        }

        iframe.style.width = INTERNAL_W + 'px';
        iframe.style.height = INTERNAL_H + 'px';
        iframe.style.padding = IFRAME_PADDING + 'px';
        iframe.style.boxSizing = 'border-box';
        iframe.style.opacity = '1';
        iframe.id = 'computer-screen';
        iframe.frameBorder = '0';
        iframe.title = 'Portfolio';

        // Hierarchy: container > scaleWrapper > jitterWrapper > iframe
        jitterWrapper.appendChild(iframe);
        scaleWrapper.appendChild(jitterWrapper);
        container.appendChild(scaleWrapper);

        this.createCssPlane(container);
    }

    /**
     * Creates a CSS plane and GL plane to properly occlude the CSS plane
     */
    createCssPlane(element: HTMLElement) {
        const object = new CSS3DObject(element);

        object.position.copy(this.position);
        object.rotation.copy(this.rotation);

        this.cssScene.add(object);

        const material = new THREE.MeshBasicMaterial();
        material.colorWrite = false;

        const geometry = new THREE.PlaneGeometry(
            this.screenSize.width,
            this.screenSize.height
        );

        const mesh = new THREE.Mesh(geometry, material);

        mesh.position.copy(object.position);
        mesh.rotation.copy(object.rotation);
        mesh.scale.copy(object.scale);

        mesh.renderOrder = -1;

        this.scene.add(mesh);
    }

    /**
     * Creates the texture layers for the computer screen
     */
    createTextureLayers() {
        const textures = this.resources.items.texture;

        const scaleFactor = 4;

        const layers = [
            {
                texture: textures.monitorSmudgeTexture,
                blending: THREE.AdditiveBlending,
                opacity: 0.05,
                offset: 24,
            },
            {
                texture: textures.monitorShadowTexture,
                blending: THREE.NormalBlending,
                opacity: 0.9,
                offset: 5,
            },
        ];

        let maxOffset = -1;

        for (const layer of layers) {
            if (!layer.texture) continue;
            const offset = layer.offset * scaleFactor;
            this.addTextureLayer(
                layer.texture,
                layer.blending,
                layer.opacity,
                offset
            );
            if (offset > maxOffset) maxOffset = offset;
        }

        return maxOffset;
    }

    /**
     * Adds a texture layer to the screen
     */
    addTextureLayer(
        texture: THREE.Texture,
        blendingMode: THREE.Blending,
        opacity: number,
        offset: number
    ) {
        const material = new THREE.MeshBasicMaterial({
            map: texture,
            blending: blendingMode,
            side: THREE.DoubleSide,
            opacity,
            transparent: true,
        });

        const geometry = new THREE.PlaneGeometry(
            this.screenSize.width,
            this.screenSize.height
        );

        const mesh = new THREE.Mesh(geometry, material);

        mesh.position.copy(
            this.offsetPosition(this.position, new THREE.Vector3(0, 0, offset))
        );

        mesh.rotation.copy(this.rotation);

        this.scene.add(mesh);
    }

    /**
     * Dimmer for perspective view of the monitor
     */
    createPerspectiveDimmer(maxOffset: number) {
        const material = new THREE.MeshBasicMaterial({
            side: THREE.DoubleSide,
            color: 0x000000,
            transparent: true,
            blending: THREE.AdditiveBlending,
        });

        const plane = new THREE.PlaneGeometry(
            this.screenSize.width,
            this.screenSize.height
        );

        const mesh = new THREE.Mesh(plane, material);

        mesh.position.copy(
            this.offsetPosition(
                this.position,
                new THREE.Vector3(0, 0, maxOffset - 5)
            )
        );

        mesh.rotation.copy(this.rotation);

        this.dimmingPlane = mesh;

        this.scene.add(mesh);
    }

    /**
     * Offsets a position vector by another vector
     */
    offsetPosition(position: THREE.Vector3, offset: THREE.Vector3) {
        const newPosition = new THREE.Vector3();
        newPosition.copy(position);
        newPosition.add(offset);
        return newPosition;
    }

    update() {
        if (this.dimmingPlane) {
            const planeNormal = new THREE.Vector3(0, 0, 1);
            const viewVector = new THREE.Vector3();
            viewVector.copy(this.camera.instance.position);
            viewVector.sub(this.position);
            viewVector.normalize();

            const dot = viewVector.dot(planeNormal);

            const dimPos = this.dimmingPlane.position;
            const camPos = this.camera.instance.position;

            const distance = Math.sqrt(
                (camPos.x - dimPos.x) ** 2 +
                (camPos.y - dimPos.y) ** 2 +
                (camPos.z - dimPos.z) ** 2
            );

            const opacity = 1 / (distance / 10000);
            const DIM_FACTOR = 0.7;

            // @ts-ignore
            this.dimmingPlane.material.opacity =
                (1 - opacity) * DIM_FACTOR + (1 - dot) * DIM_FACTOR;
        }
    }
}