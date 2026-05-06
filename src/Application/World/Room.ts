import * as THREE from 'three';
import Application from '../Application';
import setupBakedModel from '../Utils/BakedModel';
import Resources from '../Utils/Resources';

export default class Room {
    application: Application;
    scene: THREE.Scene;
    resources: Resources;

    constructor() {
        this.application = new Application();
        this.scene = this.application.scene;
        this.resources = this.application.resources;

        this.setModel();
    }

    setModel() {
        if (this.resources.items.texture.roomTexture) {
            const model = setupBakedModel(
                this.resources.items.gltfModel.roomModel,
                this.resources.items.texture.roomTexture
            );
            this.scene.add(model);
        } else {
            const model = this.resources.items.gltfModel.roomModel;
            model.scene.scale.set(900, 900, 900);
            
            // Apply baked material logic to internal materials
            model.scene.traverse((child) => {
                if (child instanceof THREE.Mesh) {
                    if (child.material.map) {
                        child.material.map.encoding = THREE.sRGBEncoding;
                        child.material.map.flipY = false;
                        
                        const bakedMaterial = new THREE.MeshBasicMaterial({
                            map: child.material.map
                        });
                        child.material = bakedMaterial;
                    }
                }
            });
            
            this.scene.add(model.scene);
        }
    }
}
