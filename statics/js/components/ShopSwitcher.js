import { BaseComponent } from './BaseComponent.js';
import { escapeHTML } from '../utils/format.js';
import { STORE, CHEVRON } from '../utils/shapes.js';

class ShopSwitcher extends BaseComponent {
    shops = [];
    selectedId = null;

    render() {
        this.classList.add('block', 'relative');
        this.innerHTML = `
        <button type="button" data-part="trigger" aria-expanded="false" class="flex w-full items-center gap-2 rounded-xl bg-primary-surface px-3 py-2 text-left cursor-pointer text-primary-on-accent transition-all hover:scale-95 active:scale-90 duration-800 ease-bouncy">
            ${STORE}
            <span class="min-w-0 flex-1 text-current group-data-collapsed/sidebar:hidden">
                <span data-part="name" class="block truncate font-bold text-xs text-current"></span>
                <span data-part="address" class="block truncate text-[0.65rem] text-current"></span>
            </span>
            ${CHEVRON}
        </button>
        <div data-part="popup" hidden class="absolute left-0 top-full z-50 mt-1 w-56 rounded-xl bg-app-white p-2 shadow-lg">
            <button type="button" data-part="create" class="w-full rounded-lg text-left font-semibold p-2 text-app-black cursor-pointer hover:bg-primary-tint">Thêm cửa hàng mới</button>
            <div data-part="list" class="mt-1 flex max-h-60 flex-col gap-1 overflow-y-auto border-t border-app-control pt-1 empty:hidden"></div>
        </div>`;
    }

    afterRender() {
        this.part('trigger').addEventListener('click', () => this.toggle());
        this.part('create').addEventListener('click', () => this.emit('shop-create'));
        this.part('list').addEventListener('click', e => {
            const option = e.target.closest('[data-id]');
            if (option) this.emit('shop-select', Number(option.dataset.id));
        });
        this.onOutside = e => { if (!this.contains(e.target)) this.toggle(false); };
        this.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                this.toggle(false);
                this.part('trigger').focus();
            }
        });
        this.setShops(this.shops, this.selectedId);
    }

    disconnectedCallback() {
        document.removeEventListener('click', this.onOutside);
    }

    part(name) {
        return this.querySelector(`[data-part="${name}"]`);
    }

    toggle(open = this.part('popup').hidden) {
        this.part('popup').hidden = !open;
        this.part('trigger').setAttribute('aria-expanded', String(open));
        document[open ? 'addEventListener' : 'removeEventListener']('click', this.onOutside);
    }

    emit(name, detail) {
        this.toggle(false);
        this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
    }

    setShops(shops = [], selectedId = null) {
        this.shops = shops;
        this.selectedId = selectedId;
        const selected = shops.find(s => s.id === selectedId);
        const name = selected?.name ?? 'Chưa có cửa hàng';

        this.part('name').textContent = name;
        this.part('address').textContent = selected?.address || 'Địa chỉ quán ăn';
        this.part('trigger').title = name;
        this.part('list').innerHTML = shops.map(shop =>
            `<button type="button" data-id="${Number(shop.id)}" ${shop.id === selectedId ? 'aria-current="true"' : ''} class="w-full truncate rounded-lg px-3 py-2 text-left text-app-black cursor-pointer hover:bg-primary-tint aria-[current=true]:bg-primary-bg">${escapeHTML(shop.name)}</button>`
        ).join('');
    }
}

customElements.define('shop-switcher', ShopSwitcher);