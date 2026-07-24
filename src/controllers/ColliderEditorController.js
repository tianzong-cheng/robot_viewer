import * as THREE from 'three';
import { CollisionGeometry } from '../models/UnifiedRobotModel.js';
import { ColliderEditorUI } from '../ui/ColliderEditorUI.js';
import { URDFColliderExporter } from '../utils/URDFColliderExporter.js';

/**
 * ColliderEditorController - Orchestrates collider editing operations
 * Coordinates between ColliderEditorUI and ColliderEditorVisualization
 */
export class ColliderEditorController {
    constructor(sceneManager, fileHandler) {
        this.sceneManager = sceneManager;
        this.fileHandler = fileHandler;
        this.model = null;
        this.ui = new ColliderEditorUI(this);
    }

    /**
     * Set the current model
     */
    setModel(model) {
        this.model = model;
        this.ui.selectedLink = null;
        this.ui.selectedCollider = null;
        this.ui.contentContainer = null;
        this.sceneManager.colliderEditorVisualization.clear();
        this.render();
    }

    /**
     * Get the current model
     */
    getModel() {
        return this.model;
    }

    /**
     * Get the SceneManager
     */
    getSceneManager() {
        return this.sceneManager;
    }

    /**
     * Re-render the panel
     */
    render() {
        this.ui.render();
    }

    /**
     * Get the bounding box dimensions of a link
     * @param {string} linkName
     * @returns {{x: number, y: number, z: number}}
     */
    getLinkBoundingBox(linkName) {
        const link = this.model.links.get(linkName);
        if (!link || !link.threeObject) {
            return { x: 0.5, y: 0.5, z: 0.5 };
        }

        const bbox = new THREE.Box3().setFromObject(link.threeObject);
        if (bbox.isEmpty()) {
            return { x: 0.5, y: 0.5, z: 0.5 };
        }
        const size = bbox.getSize(new THREE.Vector3());
        return { x: size.x, y: size.y, z: size.z };
    }

    /**
     * Handle link selection from UI
     */
    onLinkSelected(linkName) {
        // Deselect any previously selected collider
        this.sceneManager.colliderEditorVisualization.deselectCollider();
        this.render();
    }

    /**
     * Handle collider selection from UI
     */
    onColliderSelected(linkName, colliderIndex) {
        const link = this.model.links.get(linkName);
        if (!link || colliderIndex < 0 || colliderIndex >= link.collisions.length) return;

        const collision = link.collisions[colliderIndex];

        // Only select if it's a primitive (mesh colliders are not editable via sliders)
        if (collision.geometry && collision.geometry.type !== 'mesh') {
            this.sceneManager.colliderEditorVisualization.selectCollider(collision);
        }

        this.render();
    }

    /**
     * Add a new primitive collider to a link
     * @param {string} linkName
     * @param {string} shapeType - 'cylinder' | 'box' | 'sphere'
     */
    addCollider(linkName, shapeType) {
        const link = this.model.links.get(linkName);
        if (!link) return;

        const collision = new CollisionGeometry();
        collision.name = `${shapeType}_${Date.now()}`;
        collision.isOriginal = false;
        collision.edited = true;

        // Default geometry params based on bounding box
        const bbox = this.getLinkBoundingBox(linkName);
        const maxDim = Math.max(bbox.x, bbox.y, bbox.z, 0.1);

        switch (shapeType) {
            case 'cylinder':
                collision.geometry = {
                    type: 'cylinder',
                    radius: maxDim * 0.15,
                    length: maxDim * 0.5
                };
                break;
            case 'box':
                collision.geometry = {
                    type: 'box',
                    size: [maxDim * 0.3, maxDim * 0.3, maxDim * 0.3]
                };
                break;
            case 'sphere':
                collision.geometry = {
                    type: 'sphere',
                    radius: maxDim * 0.15
                };
                break;
        }

        link.collisions.push(collision);
        link._collidersEdited = true;

        // Create 3D mesh
        this.sceneManager.colliderEditorVisualization.createColliderMesh(collision, link);

        this.render();
    }

    /**
     * Delete a collider from a link
     * @param {string} linkName
     * @param {number} colliderIndex
     */
    deleteCollider(linkName, colliderIndex) {
        const link = this.model.links.get(linkName);
        if (!link || colliderIndex < 0 || colliderIndex >= link.collisions.length) return;

        const collision = link.collisions[colliderIndex];

        // Remove from scene
        this.sceneManager.colliderEditorVisualization.removeColliderMesh(collision);

        link.collisions.splice(colliderIndex, 1);
        link._collidersEdited = true;

        // Clear selected collider if it was deleted
        this.ui.selectedCollider = null;

        this.render();
    }

    /**
     * Update a collider parameter from a slider
     * @param {string} linkName
     * @param {number} colliderIndex
     * @param {string} paramType - posX/posY/posZ/rotR/rotP/rotY/radius/length/sizeX/sizeY/sizeZ
     * @param {number} value
     */
    updateColliderParam(linkName, colliderIndex, paramType, value) {
        const link = this.model.links.get(linkName);
        if (!link || colliderIndex < 0 || colliderIndex >= link.collisions.length) return;

        const collision = link.collisions[colliderIndex];
        const geo = collision.geometry;
        if (!geo) return;

        let needGeometryRebuild = false;
        let needOriginUpdate = false;

        switch (paramType) {
            case 'posX':
                collision.origin.xyz[0] = value;
                needOriginUpdate = true;
                break;
            case 'posY':
                collision.origin.xyz[1] = value;
                needOriginUpdate = true;
                break;
            case 'posZ':
                collision.origin.xyz[2] = value;
                needOriginUpdate = true;
                break;
            case 'rotR':
                collision.origin.rpy[0] = value;
                needOriginUpdate = true;
                break;
            case 'rotP':
                collision.origin.rpy[1] = value;
                needOriginUpdate = true;
                break;
            case 'rotY':
                collision.origin.rpy[2] = value;
                needOriginUpdate = true;
                break;
            case 'radius':
                if (geo.type === 'cylinder' || geo.type === 'sphere') {
                    geo.radius = value;
                    needGeometryRebuild = true;
                }
                break;
            case 'length':
                if (geo.type === 'cylinder') {
                    geo.length = value;
                    needGeometryRebuild = true;
                }
                break;
            case 'sizeX':
                if (geo.type === 'box') geo.size[0] = value;
                needGeometryRebuild = true;
                break;
            case 'sizeY':
                if (geo.type === 'box') geo.size[1] = value;
                needGeometryRebuild = true;
                break;
            case 'sizeZ':
                if (geo.type === 'box') geo.size[2] = value;
                needGeometryRebuild = true;
                break;
        }

        collision.edited = true;
        link._collidersEdited = true;

        if (needGeometryRebuild) {
            this.sceneManager.colliderEditorVisualization.updateColliderGeometry(collision);
        }
        if (needOriginUpdate) {
            this.sceneManager.colliderEditorVisualization.updateColliderOrigin(collision);
        }
    }

    /**
     * Export modified URDF
     */
    exportURDF() {
        if (!this.model) return;

        // Get original URDF text
        const file = this.fileHandler.currentModelFile;
        if (!file) {
            console.warn('No original URDF file available for export');
            return;
        }

        const modelType = this.model.threeObject?.userData?.type;
        if (modelType && modelType !== 'urdf') {
            console.warn('Export only supported for URDF models');
            return;
        }

        file.text().then(urdfText => {
            const modifiedXML = URDFColliderExporter.export(this.model, urdfText);

            // Trigger download
            const blob = new Blob([modifiedXML], { type: 'application/xml' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            const originalName = file.name.replace(/\.urdf$/i, '');
            a.download = `${originalName}_edited.urdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        });
    }
}
