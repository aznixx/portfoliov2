import * as THREE from 'three';
import Application from '../Application';
import setupBakedModel from '../Utils/BakedModel';
import Resources from '../Utils/Resources';

export default class Environment {
    application: Application;
    scene: THREE.Scene;
    resources: Resources;
    screen: THREE.Mesh | null = null;

    constructor() {
        this.application = new Application();
        this.scene = this.application.scene;
        this.resources = this.application.resources;

        this.setModel();
    }

    setModel() {
        const model = this.resources.items.gltfModel.environmentModel;

        // Lower the model as requested
        model.scene.position.y = -1500;
        model.scene.rotation.y = -Math.PI / 2; // Rotate -90 degrees
        model.scene.scale.set(900, 900, 900);

        const textureItems = this.resources.items.texture;

        model.scene.traverse((child) => {
            if (child instanceof THREE.Mesh) {
                let bakeTexture = null;

                // Match mesh names to baked textures (case-insensitive check)
                const name = child.name.toLowerCase();

                if (name.includes('plane')) {
                    bakeTexture = textureItems.bgBake;
                } else if (name.includes('cube')) {
                    bakeTexture = textureItems.bg2Bake;
                } else if (name.includes('desk')) {
                    bakeTexture = textureItems.deskBake;
                } else if (name.includes('chair')) {
                    bakeTexture = textureItems.chairBake;
                } else if (name.includes('pc')) {
                    bakeTexture = textureItems.pcBake;
                }

                if (name.includes('screen')) {
                    this.screen = child;

                    // Create an invisible hitbox for better click reliability
                    const hitboxGeom = new THREE.PlaneGeometry(1, 1);
                    const hitboxMat = new THREE.MeshBasicMaterial({
                        visible: true,
                        side: THREE.DoubleSide
                    });
                    const hitbox = new THREE.Mesh(hitboxGeom, hitboxMat);

                    // Box3 to get dimensions and true center
                    const box = new THREE.Box3().setFromObject(child);
                    const size = new THREE.Vector3();
                    const center = new THREE.Vector3();
                    box.getSize(size);
                    box.getCenter(center);

                    // Set hitbox position to the true center of the screen
                    hitbox.position.copy(center);
                    child.getWorldQuaternion(hitbox.quaternion);

                    hitbox.scale.set(size.x, size.y, 1);
                    hitbox.name = 'screen_hitbox';

                    this.scene.add(hitbox);
                    this.screen = hitbox; // Use the hitbox for raycasting instead
                }

                if (bakeTexture) {
                    bakeTexture.encoding = THREE.sRGBEncoding;
                    bakeTexture.flipY = false;

                    child.material = new THREE.MeshBasicMaterial({
                        map: bakeTexture
                    });
                } else {
                    // Fallback for meshes without specific bakes
                    if (child.material.map) {
                        child.material.map.encoding = THREE.sRGBEncoding;
                        child.material.map.flipY = false;
                    }
                }
            }
        });

        this.scene.add(model.scene);
    }

    update() { }
}
