import * as THREE from 'three';
import Application from '../Application';
import Resources from '../Utils/Resources';
import Environment from './Environment';
import MonitorScreen from './MonitorScreen';

export default class World {
    application: Application;
    scene: THREE.Scene;
    resources: Resources;

    // Objects in the scene
    environment: Environment;
    monitor: MonitorScreen;

    constructor() {
        this.application = new Application();
        this.scene = this.application.scene;
        this.resources = this.application.resources;
        // Wait for resources
        this.resources.on('ready', () => {
            // Setup
            this.environment = new Environment();
            this.monitor = new MonitorScreen();

            // Add basic lighting
            const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
            this.scene.add(ambientLight);

            const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
            directionalLight.position.set(5000, 10000, 5000);
            this.scene.add(directionalLight);
        });
    }

    update() {
        if (this.environment) this.environment.update();
        if (this.monitor) this.monitor.update();
    }
}
