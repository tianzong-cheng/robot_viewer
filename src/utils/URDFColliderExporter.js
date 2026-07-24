/**
 * URDFColliderExporter - Exports modified colliders back to URDF XML
 * Parses original URDF, replaces <collision> elements for edited links,
 * keeps unedited links untouched.
 */
export class URDFColliderExporter {
    /**
     * Format a number for URDF output (6 decimal places, trim trailing zeros)
     * @param {number} n
     * @returns {string}
     */
    static formatNumber(n) {
        return parseFloat(n.toFixed(6)).toString();
    }

    /**
     * Create a <collision> XML element string for a primitive collider
     * @param {CollisionGeometry} collision
     * @returns {string}
     */
    static createCollisionElement(collision) {
        const xyz = collision.origin.xyz.map(n => this.formatNumber(n)).join(' ');
        const rpy = collision.origin.rpy.map(n => this.formatNumber(n)).join(' ');
        const origin = `<origin xyz="${xyz}" rpy="${rpy}"/>`;

        let geometryTag = '';
        const g = collision.geometry;
        switch (g.type) {
            case 'cylinder':
                geometryTag = `<cylinder radius="${this.formatNumber(g.radius)}" length="${this.formatNumber(g.length)}"/>`;
                break;
            case 'box':
                geometryTag = `<box size="${g.size.map(n => this.formatNumber(n)).join(' ')}"/>`;
                break;
            case 'sphere':
                geometryTag = `<sphere radius="${this.formatNumber(g.radius)}"/>`;
                break;
            default:
                console.warn('Unknown geometry type for export:', g.type);
                return '';
        }

        return `        <collision name="${collision.name}">\n          ${origin}\n          <geometry>${geometryTag}</geometry>\n        </collision>`;
    }

    /**
     * Export modified URDF
     * @param {UnifiedRobotModel} model
     * @param {string} originalURDFText
     * @returns {string} Modified URDF XML string
     */
    static export(model, originalURDFText) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(originalURDFText, 'text/xml');

        // Build a map of original <collision> XML elements by link name
        const originalCollisionsMap = new Map();
        const linkElements = doc.querySelectorAll('link');
        linkElements.forEach(linkEl => {
            const name = linkEl.getAttribute('name');
            const collisionEls = linkEl.querySelectorAll(':scope > collision');
            const xmlStrings = Array.from(collisionEls).map(el => el.cloneNode(true));
            originalCollisionsMap.set(name, { linkEl, collisionEls: xmlStrings });
        });

        // Process each edited link
        model.links.forEach((link, linkName) => {
            if (!link._collidersEdited) return;

            const original = originalCollisionsMap.get(linkName);
            if (!original) return;

            // Remove all existing <collision> elements
            original.collisionEls.forEach(collisionEl => {
                // Find and remove the actual element from the DOM
                const actual = original.linkEl.querySelector(`:scope > collision[name="${collisionEl.getAttribute('name')}"]`);
                if (actual) {
                    original.linkEl.removeChild(actual);
                } else {
                    // If no name match, remove first collision element
                    const first = original.linkEl.querySelector(':scope > collision');
                    if (first) original.linkEl.removeChild(first);
                }
            });

            // Add new <collision> elements
            link.collisions.forEach(collision => {
                // For original mesh colliders, preserve original XML
                if (collision.isOriginal && collision.geometry && collision.geometry.type === 'mesh') {
                    // Find the matching original collision element
                    const origEl = original.collisionEls.find(
                        el => el.getAttribute('name') === collision.name
                    );
                    if (origEl) {
                        original.linkEl.appendChild(origEl);
                        return;
                    }
                }

                // For primitives (original or user-added), generate new XML
                if (collision.geometry && collision.geometry.type !== 'mesh') {
                    const xmlStr = this.createCollisionElement(collision);
                    const tempDiv = doc.createElement('div');
                    tempDiv.innerHTML = xmlStr;
                    const newEl = tempDiv.firstElementChild;
                    if (newEl) {
                        original.linkEl.appendChild(newEl);
                    }
                }
            });
        });

        // Serialize back to string
        const serializer = new XMLSerializer();
        return serializer.serializeToString(doc);
    }
}
