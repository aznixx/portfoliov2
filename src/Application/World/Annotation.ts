import * as THREE from 'three';
import Application from '../Application';
import Camera from '../Camera/Camera';

export default class Annotation {
    application: Application;
    camera: Camera;
    element: HTMLElement;
    position3D: THREE.Vector3;

    constructor() {
        this.application = new Application();
        this.camera = this.application.camera;
        
        this.position3D = new THREE.Vector3(-650, 1600, 200);
        this.element = this.createElement();
    }

    createElement() {
        const div = document.createElement('div');
        div.className = 'annotation-label';
        div.textContent = '[ Built with Three.js ]';
        
        div.style.position = 'absolute';
        div.style.top = '0px';
        div.style.left = '0px';
        div.style.color = '#7eed87';
        div.style.fontFamily = "'VT323', 'Courier New', monospace";
        div.style.fontSize = '24px';
        div.style.padding = '8px 16px';
        div.style.backgroundColor = 'rgba(20, 20, 20, 0.8)';
        div.style.border = '1px solid rgba(126, 237, 135, 0.5)';
        div.style.borderRadius = '8px';
        div.style.pointerEvents = 'none';
        div.style.userSelect = 'none';
        div.style.whiteSpace = 'nowrap';
        div.style.zIndex = '500';
        // Center the transform on the absolute coordinates
        div.style.transform = 'translate(-50%, -50%)';

        document.body.appendChild(div);

        return div;
    }

    update() {
        if (this.camera.instance) {
            // Add a gentle floating bob
            const time = this.application.time.elapsed;
            const currentPos = this.position3D.clone();
            currentPos.y += Math.sin(time * 0.002) * 50;

            // Calculate distance to camera to simulate 3D depth (perspective scaling)
            const distance = this.camera.instance.position.distanceTo(currentPos);
            // We tune the numerator so the text is a good readable size at normal viewing distances
            // Since max desk distance is ~5500 and monitor is ~2000, 3000 is a good baseline multiplier.
            let scale = 3500 / distance;
            
            // Cap scale so it doesn't get ridiculously large if we clip inside it
            scale = Math.min(scale, 2.5);

            // Project 3D pos to 2D screen coords
            currentPos.project(this.camera.instance);

            const x = (currentPos.x *  .5 + .5) * this.application.sizes.width;
            const y = (currentPos.y * -.5 + .5) * this.application.sizes.height;

            // Only show if it's in front of the camera
            if (currentPos.z < 1) {
                // Apply the scale along with the translation
                this.element.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`;
                this.element.style.display = 'block';
            } else {
                this.element.style.display = 'none';
            }
        }
    }
}
