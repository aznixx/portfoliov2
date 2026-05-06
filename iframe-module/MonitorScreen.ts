import * as THREE from 'three';
import { CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import EventEmitter from './EventEmitter';

// ---------------------------------------------------------------------------
// Constants — tweak these to fit your scene scale
// ---------------------------------------------------------------------------

/** The logical pixel dimensions of the monitor face */
const SCREEN_SIZE = { w: 1280, h: 1024 };

/** Inner padding of the iframe so it doesn't bleed to the very edge of the plane */
const IFRAME_PADDING = 32;

const IFRAME_SIZE = {
    w: SCREEN_SIZE.w - IFRAME_PADDING,
    h: SCREEN_SIZE.h - IFRAME_PADDING,
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface MonitorScreenOptions {
    /** The Three.js WebGL scene */
    scene: THREE.Scene;
    /** The Three.js CSS3D scene (rendered by CSS3DRenderer) */
    cssScene: THREE.Scene;
    /** The active PerspectiveCamera */
    camera: THREE.PerspectiveCamera;
    /** World-space position of the monitor face centre */
    position?: THREE.Vector3;
    /** World-space rotation of the monitor face */
    rotation?: THREE.Euler;
    /** URL to load inside the iframe */
    iframeSrc?: string;
    /**
     * Optional texture overlays applied on top of the iframe plane to give a
     * physical monitor feel (smudge, inner shadow, etc.).
     * Each entry is { texture, blending, opacity, offset }.
     */
    textureLayers?: TextureLayerConfig[];
    /**
     * Fired when the camera should zoom into the monitor view.
     * Wire this up to your camera controller.
     */
    onEnterMonitor?: () => void;
    /**
     * Fired when the camera should return to its free/orbit position.
     */
    onLeaveMonitor?: () => void;
}

export interface TextureLayerConfig {
    texture: THREE.Texture;
    blending: THREE.Blending;
    opacity: number;
    /** Z-offset (in scene units) — higher = further in front of the screen */
    offset: number;
}

// ---------------------------------------------------------------------------
// MonitorScreen
// ---------------------------------------------------------------------------

/**
 * Embeds a live <iframe> inside a Three.js scene using CSS3DRenderer.
 *
 * Usage:
 *   const monitor = new MonitorScreen({ scene, cssScene, camera, ... });
 *   // call monitor.update() inside your animation loop
 */
export default class MonitorScreen extends EventEmitter {
    private scene: THREE.Scene;
    private cssScene: THREE.Scene;
    private camera: THREE.PerspectiveCamera;

    private screenSize: THREE.Vector2;
    private position: THREE.Vector3;
    private rotation: THREE.Euler;

    private dimmingPlane: THREE.Mesh | null = null;

    // Interaction state
    private inComputer = false;
    private prevInComputer = false;
    private mouseClickInProgress = false;
    private shouldLeaveMonitor = false;

    private onEnterMonitor: (() => void) | undefined;
    private onLeaveMonitor: (() => void) | undefined;

    constructor(options: MonitorScreenOptions) {
        super();

        this.scene    = options.scene;
        this.cssScene = options.cssScene;
        this.camera   = options.camera;

        this.screenSize = new THREE.Vector2(SCREEN_SIZE.w, SCREEN_SIZE.h);

        // Defaults match a typical desk-monitor pose; override via options
        this.position = options.position ?? new THREE.Vector3(0, 950, 255);
        this.rotation = options.rotation ?? new THREE.Euler(-3 * THREE.MathUtils.DEG2RAD, 0, 0);

        this.onEnterMonitor = options.onEnterMonitor;
        this.onLeaveMonitor = options.onLeaveMonitor;

        // Build the screen
        this.initializeScreenEvents();
        this.createIframe(options.iframeSrc ?? 'https://example.com');

        const maxOffset = this.buildTextureLayers(options.textureLayers ?? []);
        this.createPerspectiveDimmer(maxOffset > 0 ? maxOffset : 0);
    }

    // -------------------------------------------------------------------------
    // Mouse / hover interaction
    // -------------------------------------------------------------------------

    private initializeScreenEvents() {
        document.addEventListener('mousemove', (event) => {
            // @ts-ignore — custom property set by the iframe's parent element
            const id = (event.target as HTMLElement).id;
            if (id === 'monitor-iframe') {
                // @ts-ignore
                event.inComputer = true;
            }

            // @ts-ignore
            this.inComputer = (event as any).inComputer ?? false;

            if (this.inComputer && !this.prevInComputer) {
                this.onEnterMonitor?.();
                this.trigger('enterMonitor');
            }

            if (!this.inComputer && this.prevInComputer && !this.mouseClickInProgress) {
                this.onLeaveMonitor?.();
                this.trigger('leftMonitor');
            }

            if (!this.inComputer && this.mouseClickInProgress && this.prevInComputer) {
                this.shouldLeaveMonitor = true;
            } else {
                this.shouldLeaveMonitor = false;
            }

            this.prevInComputer = this.inComputer;
        }, false);

        document.addEventListener('mousedown', () => {
            this.mouseClickInProgress = true;
        }, false);

        document.addEventListener('mouseup', () => {
            if (this.shouldLeaveMonitor) {
                this.onLeaveMonitor?.();
                this.trigger('leftMonitor');
                this.shouldLeaveMonitor = false;
            }
            this.mouseClickInProgress = false;
        }, false);
    }

    // -------------------------------------------------------------------------
    // Iframe + CSS3D plane
    // -------------------------------------------------------------------------

    /**
     * Creates the <iframe> DOM element and mounts it as a CSS3DObject in the
     * CSS scene, then punches a matching "hole" in the WebGL depth buffer so
     * the iframe shows through the 3D geometry.
     */
    private createIframe(src: string) {
        // Wrapper div — gives the CSS3DObject a defined size
        const container = document.createElement('div');
        container.style.width   = this.screenSize.width + 'px';
        container.style.height  = this.screenSize.height + 'px';
        container.style.opacity = '1';
        container.style.background = '#1d2e2f';
        container.style.pointerEvents = 'auto';

        // The actual iframe
        const iframe = document.createElement('iframe');
        iframe.src           = src;
        iframe.style.width   = this.screenSize.width + 'px';
        iframe.style.height  = this.screenSize.height + 'px';
        iframe.style.padding = IFRAME_PADDING + 'px';
        iframe.style.boxSizing = 'border-box';
        iframe.style.opacity = '1';
        iframe.id            = 'monitor-iframe'; // used by initializeScreenEvents
        iframe.frameBorder   = '0';
        iframe.title         = 'Monitor';

        container.appendChild(iframe);
        this.createCssPlane(container);
    }

    /**
     * Wraps an HTML element in a CSS3DObject (added to cssScene) and creates a
     * matching invisible WebGL plane (added to scene) to write to the depth
     * buffer — this is the "hole punch" technique.
     */
    private createCssPlane(element: HTMLElement) {
        // --- CSS3D side ---
        const cssObject = new CSS3DObject(element);
        cssObject.position.copy(this.position);
        cssObject.rotation.copy(this.rotation);
        this.cssScene.add(cssObject);

        // --- WebGL side: depth-only occlusion mask ---
        const material = new THREE.MeshBasicMaterial();
        material.colorWrite = false; // write depth, not colour → "punches a hole"

        const geometry = new THREE.PlaneGeometry(
            this.screenSize.width,
            this.screenSize.height
        );

        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.copy(cssObject.position);
        mesh.rotation.copy(cssObject.rotation);
        mesh.scale.copy(cssObject.scale);
        mesh.renderOrder = -1; // render before everything else

        this.scene.add(mesh);
    }

    // -------------------------------------------------------------------------
    // Texture overlays
    // -------------------------------------------------------------------------

    /**
     * Adds each texture layer on top of the iframe plane.
     * Returns the maximum z-offset used (needed for the dimmer).
     */
    private buildTextureLayers(layers: TextureLayerConfig[]): number {
        let maxOffset = -1;
        for (const layer of layers) {
            this.addTextureLayer(layer.texture, layer.blending, layer.opacity, layer.offset);
            if (layer.offset > maxOffset) maxOffset = layer.offset;
        }
        return maxOffset;
    }

    private addTextureLayer(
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
        mesh.position.copy(this.offsetPosition(this.position, new THREE.Vector3(0, 0, offset)));
        mesh.rotation.copy(this.rotation);

        this.scene.add(mesh);
    }

    // -------------------------------------------------------------------------
    // Perspective dimmer
    // -------------------------------------------------------------------------

    /**
     * Adds a black semi-transparent plane whose opacity is updated each frame
     * based on camera angle and distance — dims the screen when viewed from
     * a steep angle or far away.
     */
    private createPerspectiveDimmer(maxOffset: number) {
        const material = new THREE.MeshBasicMaterial({
            side: THREE.DoubleSide,
            color: 0x000000,
            transparent: true,
            blending: THREE.AdditiveBlending,
        });

        const mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(this.screenSize.width, this.screenSize.height),
            material
        );

        mesh.position.copy(
            this.offsetPosition(this.position, new THREE.Vector3(0, 0, maxOffset - 5))
        );
        mesh.rotation.copy(this.rotation);

        this.dimmingPlane = mesh;
        this.scene.add(mesh);
    }

    // -------------------------------------------------------------------------
    // Per-frame update — call this from your animation loop
    // -------------------------------------------------------------------------

    update() {
        if (!this.dimmingPlane) return;

        const planeNormal = new THREE.Vector3(0, 0, 1);
        const viewVector  = new THREE.Vector3()
            .copy(this.camera.position)
            .sub(this.position)
            .normalize();

        const dot = viewVector.dot(planeNormal);

        const dimPos = this.dimmingPlane.position;
        const camPos = this.camera.position;
        const distance = camPos.distanceTo(dimPos);

        const opacity   = 1 / (distance / 10000);
        const DIM_FACTOR = 0.7;

        // @ts-ignore
        (this.dimmingPlane.material as THREE.MeshBasicMaterial).opacity =
            (1 - opacity) * DIM_FACTOR + (1 - dot) * DIM_FACTOR;
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private offsetPosition(position: THREE.Vector3, offset: THREE.Vector3): THREE.Vector3 {
        return new THREE.Vector3().copy(position).add(offset);
    }

    /** Removes all scene objects created by this instance */
    dispose() {
        this.scene.children
            .filter(c => c instanceof THREE.Mesh)
            .forEach(c => this.scene.remove(c));
        this.cssScene.children.forEach(c => this.cssScene.remove(c));
    }
}
