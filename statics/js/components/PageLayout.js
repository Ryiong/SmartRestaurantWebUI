import { BaseComponent } from './BaseComponent.js';

const BADGES = {
    active: ['Hoạt động', 'bg-app-success text-app-on-success'],
    pending: ['Chờ duyệt', 'bg-primary-tint text-primary-on-tint'],
    rejected: ['Từ chối', 'bg-app-danger text-app-on-danger'],
    locked: ['Đã khoá', 'bg-app-danger text-app-on-danger'],
};

class PageLayout extends BaseComponent {
    static get observedAttributes() {
        return ['heading', 'shop-name', 'status'];
    }

    attributeChangedCallback() {
        if (this._rendered) this.syncHeader();
    }

    render() {
        const children = [...this.childNodes];
        this.classList.add('flex', 'flex-col', 'min-h-dvh');
        this.innerHTML = `
        <header class="sticky top-0 z-10 flex h-16 items-center justify-between gap-3 bg-app-white px-6 shadow-sm">
            <p data-part="title" class="truncate font-bold text-primary-surface"></p>
            <span data-part="badge" class="shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold uppercase"></span>
        </header>
        <div data-part="content" class="flex flex-1 flex-col gap-4 p-6"></div>`;
        this.querySelector('[data-part="content"]').append(...children);
    }

    afterRender() {
        this.syncHeader();
    }

    syncHeader() {
        const shop = this.getAttribute('shop-name');
        const heading = this.getAttribute('heading') || '';
        this.querySelector('[data-part="title"]').textContent = shop ? `${shop} / ${heading}` : heading;

        const badge = this.querySelector('[data-part="badge"]');
        const [text, color] = BADGES[this.getAttribute('status')] ?? ['', ''];
        badge.textContent = text;
        badge.hidden = !text;
        badge.className = `shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold uppercase ${color}`;
    }
}

customElements.define('page-layout', PageLayout);