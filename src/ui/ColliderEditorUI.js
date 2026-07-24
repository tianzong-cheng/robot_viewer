/**
 * ColliderEditorUI - Panel DOM creation and management for the Collider Editor
 * Builds link list, collider list, and slider controls
 */
export class ColliderEditorUI {
    constructor(controller) {
        this.controller = controller;
        this.selectedLink = null;
        this.selectedCollider = null;
        this.contentContainer = null;
    }

    /**
     * Get the panel content container, creating if needed
     */
    getContentContainer() {
        if (!this.contentContainer) {
            this.contentContainer = document.getElementById('collider-editor-content');
        }
        return this.contentContainer;
    }

    /**
     * Render the full panel from scratch
     */
    render() {
        const container = this.getContentContainer();
        if (!container) return;

        const model = this.controller.getModel();
        if (!model || !model.links || model.links.size === 0) {
            container.innerHTML = `<div class="empty-state">${window.i18n.t('noModelLoaded')}</div>`;
            return;
        }

        container.innerHTML = '';

        // Section 1: Link selector
        const linkSection = document.createElement('div');
        linkSection.className = 'collider-section';
        const linkTitle = document.createElement('div');
        linkTitle.className = 'collider-section-title';
        linkTitle.textContent = window.i18n.t('selectLink');
        linkSection.appendChild(linkTitle);

        const linkList = document.createElement('div');
        linkList.className = 'collider-link-list';
        model.links.forEach((link, name) => {
            const linkItem = document.createElement('div');
            linkItem.className = 'collider-link-item';
            if (this.selectedLink === name) {
                linkItem.classList.add('selected');
            }
            const linkName = document.createElement('span');
            linkName.textContent = name;
            const badge = document.createElement('span');
            badge.className = 'collider-count-badge';
            badge.textContent = link.collisions.length;
            linkItem.appendChild(linkName);
            linkItem.appendChild(badge);
            linkItem.addEventListener('click', () => {
                this.selectedLink = name;
                this.selectedCollider = null;
                this.controller.onLinkSelected(name);
            });
            linkList.appendChild(linkItem);
        });
        linkSection.appendChild(linkList);
        container.appendChild(linkSection);

        // Section 2: Colliders for selected link
        if (this.selectedLink) {
            this.renderCollidersSection(container);
        }
    }

    /**
     * Render the colliders section for the selected link
     */
    renderCollidersSection(container) {
        const link = this.controller.getModel().links.get(this.selectedLink);
        if (!link) return;

        const colliderSection = document.createElement('div');
        colliderSection.className = 'collider-section';

        const colliderTitle = document.createElement('div');
        colliderTitle.className = 'collider-section-title';
        colliderTitle.textContent = `${window.i18n.t('colliders')} (${link.collisions.length})`;
        colliderSection.appendChild(colliderTitle);

        // Add collider buttons
        const addButtonContainer = document.createElement('div');
        addButtonContainer.className = 'collider-add-buttons';
        ['cylinder', 'box', 'sphere'].forEach(shape => {
            const btn = document.createElement('button');
            btn.className = 'collider-add-btn';
            btn.textContent = `+ ${window.i18n.t(shape)}`;
            btn.addEventListener('click', () => {
                this.controller.addCollider(this.selectedLink, shape);
            });
            addButtonContainer.appendChild(btn);
        });
        colliderSection.appendChild(addButtonContainer);

        // Collider list
        if (link.collisions.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'empty-state';
            empty.style.fontSize = '11px';
            empty.textContent = window.i18n.t('noColliders');
            colliderSection.appendChild(empty);
        } else {
            const colliderList = document.createElement('div');
            colliderList.className = 'collider-list';
            link.collisions.forEach((collision, index) => {
                const item = document.createElement('div');
                item.className = 'collider-item';
                if (this.selectedCollider === collision) {
                    item.classList.add('selected');
                }
                const typeLabel = document.createElement('span');
                typeLabel.className = 'collider-type-label';
                typeLabel.textContent = collision.geometry?.type || 'mesh';
                const nameLabel = document.createElement('span');
                nameLabel.className = 'collider-name';
                nameLabel.textContent = collision.name;
                const deleteBtn = document.createElement('button');
                deleteBtn.className = 'collider-delete-btn';
                deleteBtn.textContent = '✕';
                deleteBtn.title = window.i18n.t('deleteCollider');
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.controller.deleteCollider(this.selectedLink, index);
                });

                item.appendChild(typeLabel);
                item.appendChild(nameLabel);
                item.appendChild(deleteBtn);
                item.addEventListener('click', () => {
                    this.selectedCollider = collision;
                    this.controller.onColliderSelected(this.selectedLink, index);
                });
                colliderList.appendChild(item);
            });
            colliderSection.appendChild(colliderList);
        }

        container.appendChild(colliderSection);

        // Section 3: Properties for selected collider
        if (this.selectedCollider) {
            this.renderPropertiesSection(container);
        }

        // Export button
        const exportBtn = document.createElement('button');
        exportBtn.className = 'collider-export-btn';
        exportBtn.textContent = window.i18n.t('exportURDF');
        exportBtn.addEventListener('click', () => {
            this.controller.exportURDF();
        });
        container.appendChild(exportBtn);
    }

    /**
     * Render the properties (sliders) section for the selected collider
     */
    renderPropertiesSection(container) {
        const collision = this.selectedCollider;
        const geo = collision.geometry;
        if (!geo) return;

        const propsSection = document.createElement('div');
        propsSection.className = 'collider-section';

        const propsTitle = document.createElement('div');
        propsTitle.className = 'collider-section-title';
        propsTitle.textContent = window.i18n.t('shape') + ': ' + window.i18n.t(geo.type);
        propsSection.appendChild(propsTitle);

        // Compute bounding box for slider ranges
        const bbox = this.controller.getLinkBoundingBox(this.selectedLink);
        const maxDim = Math.max(bbox.x, bbox.y, bbox.z, 0.1);
        const range = Math.ceil(maxDim * 2);
        const posRange = range;
        const sizeMax = range;

        // Position sliders (common to all shapes)
        propsSection.appendChild(this.createSliderRow(
            window.i18n.t('position') + ' X',
            collision.origin.xyz[0], -posRange, posRange, 0.001, 'm',
            (val) => this.controller.updateColliderParam(this.selectedLink, this.getColliderIndex(), 'posX', val)
        ));
        propsSection.appendChild(this.createSliderRow(
            window.i18n.t('position') + ' Y',
            collision.origin.xyz[1], -posRange, posRange, 0.001, 'm',
            (val) => this.controller.updateColliderParam(this.selectedLink, this.getColliderIndex(), 'posY', val)
        ));
        propsSection.appendChild(this.createSliderRow(
            window.i18n.t('position') + ' Z',
            collision.origin.xyz[2], -posRange, posRange, 0.001, 'm',
            (val) => this.controller.updateColliderParam(this.selectedLink, this.getColliderIndex(), 'posZ', val)
        ));

        // Rotation sliders (common to all shapes)
        propsSection.appendChild(this.createSliderRow(
            window.i18n.t('rotation') + ' R',
            collision.origin.rpy[0], -Math.PI, Math.PI, 0.01, 'rad',
            (val) => this.controller.updateColliderParam(this.selectedLink, this.getColliderIndex(), 'rotR', val)
        ));
        propsSection.appendChild(this.createSliderRow(
            window.i18n.t('rotation') + ' P',
            collision.origin.rpy[1], -Math.PI, Math.PI, 0.01, 'rad',
            (val) => this.controller.updateColliderParam(this.selectedLink, this.getColliderIndex(), 'rotP', val)
        ));
        propsSection.appendChild(this.createSliderRow(
            window.i18n.t('rotation') + ' Y',
            collision.origin.rpy[2], -Math.PI, Math.PI, 0.01, 'rad',
            (val) => this.controller.updateColliderParam(this.selectedLink, this.getColliderIndex(), 'rotY', val)
        ));

        // Shape-specific sliders
        if (geo.type === 'cylinder') {
            propsSection.appendChild(this.createSliderRow(
                window.i18n.t('radius'),
                geo.radius, 0.01, sizeMax, 0.001, 'm',
                (val) => this.controller.updateColliderParam(this.selectedLink, this.getColliderIndex(), 'radius', val)
            ));
            propsSection.appendChild(this.createSliderRow(
                window.i18n.t('length'),
                geo.length, 0.01, sizeMax * 2, 0.001, 'm',
                (val) => this.controller.updateColliderParam(this.selectedLink, this.getColliderIndex(), 'length', val)
            ));
        } else if (geo.type === 'box') {
            propsSection.appendChild(this.createSliderRow(
                window.i18n.t('size') + ' X',
                geo.size[0], 0.01, sizeMax, 0.001, 'm',
                (val) => this.controller.updateColliderParam(this.selectedLink, this.getColliderIndex(), 'sizeX', val)
            ));
            propsSection.appendChild(this.createSliderRow(
                window.i18n.t('size') + ' Y',
                geo.size[1], 0.01, sizeMax, 0.001, 'm',
                (val) => this.controller.updateColliderParam(this.selectedLink, this.getColliderIndex(), 'sizeY', val)
            ));
            propsSection.appendChild(this.createSliderRow(
                window.i18n.t('size') + ' Z',
                geo.size[2], 0.01, sizeMax, 0.001, 'm',
                (val) => this.controller.updateColliderParam(this.selectedLink, this.getColliderIndex(), 'sizeZ', val)
            ));
        } else if (geo.type === 'sphere') {
            propsSection.appendChild(this.createSliderRow(
                window.i18n.t('radius'),
                geo.radius, 0.01, sizeMax, 0.001, 'm',
                (val) => this.controller.updateColliderParam(this.selectedLink, this.getColliderIndex(), 'radius', val)
            ));
        }

        container.appendChild(propsSection);
    }

    /**
     * Helper: get the index of the selected collider
     */
    getColliderIndex() {
        if (!this.selectedCollider || !this.selectedLink) return -1;
        const link = this.controller.getModel().links.get(this.selectedLink);
        if (!link) return -1;
        return link.collisions.indexOf(this.selectedCollider);
    }

    /**
     * Create a slider row following the JointControlsUI pattern
     * @param {string} label
     * @param {number} value
     * @param {number} min
     * @param {number} max
     * @param {number} step
     * @param {string} unit
     * @param {Function} onInput - Callback receives the new value
     * @returns {HTMLElement}
     */
    createSliderRow(label, value, min, max, step, unit, onInput) {
        const row = document.createElement('div');
        row.className = 'collider-slider-row';

        const labelEl = document.createElement('div');
        labelEl.className = 'collider-slider-label';
        labelEl.textContent = label;

        const sliderContainer = document.createElement('div');
        sliderContainer.className = 'collider-slider-container';

        const slider = document.createElement('input');
        slider.type = 'range';
        slider.className = 'collider-slider';
        slider.min = min;
        slider.max = max;
        slider.step = step;
        slider.value = value;

        const valueInput = document.createElement('input');
        valueInput.type = 'number';
        valueInput.className = 'collider-value-input';
        valueInput.step = step;
        valueInput.value = parseFloat(value.toFixed(6));

        const valueUnit = document.createElement('span');
        valueUnit.className = 'collider-value-unit';
        valueUnit.textContent = unit;

        slider.addEventListener('input', () => {
            const val = parseFloat(slider.value);
            valueInput.value = parseFloat(val.toFixed(6));
            onInput(val);

            // Throttle render with rAF
            if (!slider._pendingRender) {
                slider._pendingRender = true;
                requestAnimationFrame(() => {
                    this.controller.getSceneManager().render();
                    slider._pendingRender = false;
                });
            }
        });

        valueInput.addEventListener('change', () => {
            let val = parseFloat(valueInput.value);
            if (isNaN(val)) {
                val = value;
                valueInput.value = val;
                return;
            }
            val = Math.max(min, Math.min(max, val));
            slider.value = val;
            onInput(val);
            this.controller.getSceneManager().render();
        });

        sliderContainer.appendChild(slider);

        const valueInputContainer = document.createElement('div');
        valueInputContainer.className = 'collider-value-input-container';
        valueInputContainer.appendChild(valueInput);
        valueInputContainer.appendChild(valueUnit);

        row.appendChild(labelEl);
        row.appendChild(sliderContainer);
        row.appendChild(valueInputContainer);

        return row;
    }
}
