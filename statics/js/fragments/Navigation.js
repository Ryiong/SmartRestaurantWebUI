import { BaseComponent } from '../components/BaseComponent.js';
import '../components/SidebarCustom.js';
import '../components/ShopSwitcher.js';
import { AuthServices } from '../services/AuthServices.js';
import { LOGIN_URL, SHOP_URL } from '../config.js';
import { escapeHTML } from '../utils/format.js';
import { LOGO } from '../utils/shapes.js';

const MENU = [
    {
        label: 'Vận hành', items: [
            { id: 'overview', text: 'Tổng quan', icon: 'overview' },
            { id: 'tables', text: 'Điều phối bàn', icon: 'table' },
            { id: 'orders', text: 'Đơn hàng', icon: 'order' },
        ]
    },
    {
        label: 'Quản lý', items: [
            { id: 'menu', text: 'Thực đơn', icon: 'menu' },
            { id: 'storage', text: 'Kho nguyên liệu', icon: 'storage' },
            { id: 'staff', text: 'Nhân sự', icon: 'staff' },
            { id: 'printers', text: 'Thiết lập in', icon: 'printer' },
        ]
    },
    {
        label: 'Cài đặt', items: [
            { id: 'shop-settings', text: 'Cài đặt cửa hàng', icon: 'shop-setting' },
            { id: 'settings', text: 'Cài đặt chung', icon: 'setting' },
        ]
    },
];

// Mục vẫn bấm được khi cửa hàng chưa hoạt động. Không có shop-status thì coi như đang hoạt động
const ALLOWED = {
    loading: ['overview', 'settings'],
    none: ['overview', 'settings'],
    pending: ['overview', 'shop-settings', 'settings'],
    rejected: ['overview', 'shop-settings', 'settings'],
    locked: ['overview', 'shop-settings', 'settings'],
};

// trang không nằm trong menu, luôn mở được
const HIDDEN_PAGES = ['create-shop'];

const TEXTS = {
    'user-name': 'Tên người đăng nhập',
    'user-role': 'Tên chức vụ',
};

const HIDE = 'group-data-collapsed/sidebar:hidden';

class AppNavigation extends BaseComponent {
    static get observedAttributes() {
        return [...Object.keys(TEXTS), 'active', 'shop-status'];
    }

    attributeChangedCallback(name, oldValue, value) {
        if (!this._rendered) return;
        if (name === 'active') this.highlight(value);
        else if (name === 'shop-status') this.syncAccess();
        else this.syncText(name);
    }

    get pages() {
        const selector = this.getAttribute('target');
        const root = selector ? document.querySelector(selector) : document;
        return [...(root?.querySelectorAll('[data-page]') ?? [])];
    }

    render() {
        const base = this.pages.length ? '' : SHOP_URL;
        const groups = MENU.map(group => `
            <sidebar-group label="${escapeHTML(group.label)}">
                ${group.items.map(item => `<sidebar-item data-id="${item.id}" icon="${item.icon}" text="${escapeHTML(item.text)}" href="${base}#${item.id}"></sidebar-item>`).join('')}
            </sidebar-group>`).join('');

        this.classList.add('block', 'shrink-0', 'sticky', 'top-0', 'h-dvh', 'z-40'); // z để popup nằm trên nội dung
        this.innerHTML = `
        <custom-sidebar class="h-full!">
            <div slot="header" class="flex flex-col gap-3">
                <div class="flex items-center gap-3 justify-center">
                    ${LOGO}
                    <div class="min-w-0 flex-1 ${HIDE}">
                        <p class="truncate font-bold text-primary-on-accent">Smart Restaurant</p>
                        <p class="truncate text-xs text-primary-on-accent">Không gian vận hành</p>
                    </div>
                </div>
                <shop-switcher></shop-switcher>
            </div>
            ${groups}
            <div slot="footer" class="flex flex-col gap-2">
                <div class="min-w-0">
                    <p data-text="user-name" class="truncate font-bold text-primary-on-accent"></p>
                    <p class="truncate text-xs text-primary-on-accent"><span data-text="user-role" class="text-current"></span></p>
                </div>
                <sidebar-item icon="logout" text="Đăng xuất" variant="danger" action="logout"></sidebar-item>
            </div>
        </custom-sidebar>`;
    }

    afterRender() {
        Object.keys(TEXTS).forEach(name => this.syncText(name));

        this.addEventListener('click', e => {
            const item = e.target.closest('sidebar-item[data-id]');
            if (item && this.hasAttribute('local')) {
                e.preventDefault();
                this.show(item.dataset.id);
            }
        });
        this.addEventListener('sidebar-action', e => {
            if (e.detail === 'logout') this.logout();
        });

        if (this.pages.length && !this.hasAttribute('local')) {
            this.onHashChange = () => this.show(location.hash.slice(1));
            window.addEventListener('hashchange', this.onHashChange);
            this.onHashChange();
        } else if (this.pages.length) {
            this.show(this.getAttribute('active'));
        } else {
            this.highlight(this.getAttribute('active'));
        }
        this.syncAccess();
    }

    isAllowed(id) {
        const allowed = ALLOWED[this.getAttribute('shop-status')];
        return !allowed || allowed.includes(id) || HIDDEN_PAGES.includes(id);
    }

    /** Khoá các mục theo trạng thái cửa hàng, rồi mở lại đúng trang trên URL */
    syncAccess() {
        this.querySelectorAll('sidebar-item[data-id]').forEach(item =>
            item.toggleAttribute('disabled', !this.isAllowed(item.dataset.id)));
        if (this.pages.length) {
            this.show(this.hasAttribute('local') ? this.current : location.hash.slice(1));
        }
    }

    setShops(shops, selectedId) {
        this.querySelector('shop-switcher').setShops(shops, selectedId);
    }

    connectedCallback() {
        super.connectedCallback();
        if (this.onHashChange) window.addEventListener('hashchange', this.onHashChange);
    }

    disconnectedCallback() {
        window.removeEventListener('hashchange', this.onHashChange);
    }

    show(id) {
        const pages = this.pages;
        // trang bị khoá thì hiện trang đầu, URL giữ nguyên để mở lại khi được phép
        const current = pages.find(p => p.dataset.page === id && this.isAllowed(id)) || pages[0];
        if (!current) return;
        pages.forEach(p => p.hidden = p !== current);
        this.current = current.dataset.page;
        this.highlight(current.dataset.page);
        this.dispatchEvent(new CustomEvent('page-change', { detail: current.dataset.page, bubbles: true }));
    }

    highlight(id) {
        this.querySelectorAll('sidebar-item[data-id]').forEach(item =>
            item.toggleAttribute('active', item.dataset.id === id));
    }

    syncText(name) {
        const element = this.querySelector(`[data-text="${name}"]`);
        if (element) element.textContent = this.getAttribute(name) || TEXTS[name];
    }

    async logout() {
        const event = new CustomEvent('navigation-logout', { bubbles: true, cancelable: true });
        if (!this.dispatchEvent(event)) return;
        try {
            await AuthServices.logout();
        } catch (error) {
            console.error(error);
        }
        location.replace(LOGIN_URL);
    }
}

customElements.define('app-navigation', AppNavigation);