import { BaseComponent } from "./BaseComponent.js";
import { escapeHTML } from "../utils/format.js";
import { loadIcon } from "../utils/icon.js";

class CustomButton extends BaseComponent {
    static get observedAttributes() {
        return ['loading', 'disabled', 'text', 'icon-size', 'data-width', 'data-height'];
    }

    attributeChangedCallback(name) {
        if (!this._rendered) return;
        if (name === 'text') {
            this.querySelector('.btn-text').textContent = this.getAttribute('text') || 'Submit';
        } else if (name === 'icon-size') {
            this.syncIconSize();
        } else {
            this.syncState();
        }
    }

    render() {
        const text = escapeHTML(this.getAttribute('text') || 'Submit');
        const variant = escapeHTML(this.getAttribute('variant') || 'agree');
        const type = escapeHTML(this.getAttribute('type') || 'button');
        const dataWidth = escapeHTML(this.getAttribute('data-width') || 'full');
        const dataHeight = escapeHTML(this.getAttribute('data-height') || 'full');
        const iconHTML = this.getAttribute('icon')
            ? `<span class="btn-icon text-current" aria-hidden="true" style="display:inline-flex; flex-shrink:0; width:var(--icon-size, 20px); height:var(--icon-size, 20px);"></span>`
            : '';

        this.innerHTML = `
        <button type="${type}" class="w-${dataWidth} h-${dataHeight} flex justify-center items-center-safe gap-2 pt-2.5 pb-2.5 pl-5 pr-5 rounded-full cursor-pointer transition-all duration-800 ease-bouncy hover:scale-105 active:scale-85 btn-${variant}">
            ${iconHTML}
            <span class="btn-text font-bold text-current">${text}</span>
        </button>
        `;
    }

    afterRender() {
        this.syncState();
        this.syncIconSize();
        this.renderIcon();
    }

    syncIconSize() {
        const size = (this.getAttribute('icon-size') || '').trim();
        if (!size) {
            this.style.removeProperty('--icon-size');
            return;
        }
        this.style.setProperty('--icon-size', /^\d+(\.\d+)?$/.test(size) ? `${size}px` : size);
    }

    syncState() {
        const btn = this.querySelector('button');
        const isLoading = this.hasAttribute('loading');
        btn.disabled = isLoading || this.hasAttribute('disabled');
        btn.classList.toggle('is-loading', isLoading);
        btn.setAttribute('aria-busy', String(isLoading));
    }

    async renderIcon() {
        const slot = this.querySelector('.btn-icon');
        if (!slot) return;
        slot.innerHTML = await loadIcon(this.getAttribute('icon'));
        const svg = slot.querySelector('svg');
        svg?.setAttribute('width', '100%');
        svg?.setAttribute('height', '100%');
    }
}

customElements.define('custom-button', CustomButton);