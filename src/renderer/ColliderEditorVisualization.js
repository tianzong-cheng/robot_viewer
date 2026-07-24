import * as THREE from 'three';

/**
 * ColliderEditorVisualization - Manages 3D visualization of editable colliders
 * Creates, updates, highlights, and removes Three.js meshes for primitive colliders
 */
export class ColliderEditorVisualization {
    constructor(sceneManager) {
        this.sceneManager = sceneManager;
        this.selectedCollider = null;
        this.highlightMaterial = new THREE.MeshPhongMaterial({
            transparent: true,
            opacity: 0.5,
            shininess: 2.5,
            color: 0x00ff00,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
        });
    }

    /**
     * Create Three.js geometry for a primitive collider
     * @param {Object} geometry - { type: 'cylinder'|'box'|'sphere', ...params }
     * @returns {THREE.BufferGeometry}
     */
    createGeometry(geometry) {
        switch (geometry.type) {
            case 'cylinder':
                return new THREE.CylinderGeometry(
                    geometry.radius,
                    geometry.radius,
                    geometry.length,
                    32
                );
            case 'box':
                return new THREE.BoxGeometry(
                    geometry.size[0],
                    geometry.size[1],
                    geometry.size[2]
                );
            case 'sphere':
                return new THREE.SphereGeometry(geometry.radius, 32, 16);
            default:
                console.warn('Unknown collider geometry type:', geometry.type);
                return new THREE.BoxGeometry(0.1, 0.1, 0.1);
        }
    }

    /**
     * Create a collider mesh and add it to the scene under the link
     * @param {CollisionGeometry} collision - The collision data object
     * @param {Link} link - The parent link
     * @returns {THREE.Group} The collider group
     */
    createColliderMesh(collision, link) {
        const geo = this.createGeometry(collision.geometry);
        const mesh = new THREE.Mesh(geo);

        const group = new THREE.Group();
        group.name = collision.name;
        group.isURDFCollider = true;
        group.add(mesh);

        // Apply origin (position + rotation)
        group.position.set(
            collision.origin.xyz[0],
            collision.origin.xyz[1],
            collision.origin.xyz[2]
        );
        group.rotation.set(
            collision.origin.rpy[0],
            collision.origin.rpy[1],
            collision.origin.rpy[2]
        );

        collision.threeObject = group;

        // Add as child of link's Three.js object
        if (link.threeObject) {
            link.threeObject.add(group);
        }

        // Register with VisualizationManager for collision display
        this.sceneManager.visualizationManager.addCollider(group);

        return group;
    }

    /**
     * Update collider geometry (when slider changes shape params)
     * @param {CollisionGeometry} collision
     */
    updateColliderGeometry(collision) {
        if (!collision.threeObject) return;

        const mesh = collision.threeObject.children[0];
        if (!mesh) return;

        mesh.geometry.dispose();
        mesh.geometry = this.createGeometry(collision.geometry);
        // Reset scale to 1 — urdf-loader uses unit geometry + scale, but our
        // createGeometry builds the actual-sized geometry, so scale must be 1
        mesh.scale.set(1, 1, 1);

        this.sceneManager.redraw();
    }

    /**
     * Update collider origin (when slider changes position/rotation)
     * @param {CollisionGeometry} collision
     */
    updateColliderOrigin(collision) {
        if (!collision.threeObject) return;

        collision.threeObject.position.set(
            collision.origin.xyz[0],
            collision.origin.xyz[1],
            collision.origin.xyz[2]
        );
        collision.threeObject.rotation.set(
            collision.origin.rpy[0],
            collision.origin.rpy[1],
            collision.origin.rpy[2]
        );

        this.sceneManager.redraw();
    }

    /**
     * Select a collider for editing (highlight it)
     * @param {CollisionGeometry} collision
     */
    selectCollider(collision) {
        // Deselect previous
        if (this.selectedCollider && this.selectedCollider !== collision) {
            this.deselectCollider();
        }

        this.selectedCollider = collision;

        if (collision.threeObject) {
            collision.threeObject.traverse((child) => {
                if (child.isMesh) {
                    child.material = this.highlightMaterial;
                }
            });
        }

        // Auto-enable collision display
        const collisionBtn = document.getElementById('show-collision');
        if (collisionBtn && collisionBtn.getAttribute('data-checked') !== 'true') {
            collisionBtn.click();
        }
    }

    /**
     * Deselect the currently selected collider
     */
    deselectCollider() {
        if (this.selectedCollider && this.selectedCollider.threeObject) {
            // Revert to standard collision material
            this.selectedCollider.threeObject.traverse((child) => {
                if (child.isMesh) {
                    child.material = new THREE.MeshPhongMaterial({
                        transparent: true,
                        opacity: 0.35,
                        shininess: 2.5,
                        premultipliedAlpha: true,
                        color: 0xffbe38,
                        polygonOffset: true,
                        polygonOffsetFactor: -1,
                        polygonOffsetUnits: -1,
                    });
                }
            });
        }
        this.selectedCollider = null;
    }

    /**
     * Remove a collider mesh from the scene
     * @param {CollisionGeometry} collision
     */
    removeColliderMesh(collision) {
        if (!collision.threeObject) return;

        // Deselect if selected
        if (this.selectedCollider === collision) {
            this.deselectCollider();
        }

        // Unregister from VisualizationManager
        this.sceneManager.visualizationManager.removeCollider(collision.threeObject);

        // Dispose geometry
        collision.threeObject.traverse((child) => {
            if (child.isMesh) {
                child.geometry.dispose();
                if (child.material) child.material.dispose();
            }
        });

        // Remove from parent
        if (collision.threeObject.parent) {
            collision.threeObject.parent.remove(collision.threeObject);
        }

        collision.threeObject = null;
    }

    /**
     * Clear all state
     */
    clear() {
        this.deselectCollider();
    }
}
