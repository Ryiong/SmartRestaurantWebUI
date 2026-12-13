import { BaseComponent } from './BaseComponent.js';
import './CustomButton.js';

const icon = (path, color) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="size-28 ${color}">${path}</svg>`;

const STATES = {
    loading: { title: 'Đang tải...', text: '' },
    error: { title: 'Không tải được dữ liệu', text: '' },
    none: {
        title: 'Chưa có cửa hàng nào',
        text: 'Hiện tại bạn chưa có cửa hàng nào. Hãy tạo cửa hàng ngay',
        icon: icon('<path d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>', 'text-primary-surface2'),
    },
    pending: {
        title: 'Đang chờ duyệt',
        text: 'Cửa hàng sẽ được đưa vào hoạt động và các tính năng sẽ được mở khoá sau khi quản trị viên phê duyệt cửa hàng',
        icon: icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 'text-primary-on-tint'),
    },
    rejected: {
        title: 'Cửa hàng bị từ chối',
        text: 'Tất cả các chức năng không khả dụng. Vui lòng mở cài đặt cửa hàng để điều chỉnh thông tin theo lý do để quản trị viên xét duyệt lại',
        icon: icon('<circle cx="12" cy="12" r="9"/><path d="M5.6 18.4L18.4 5.6"/>', 'text-app-on-danger'),
    },
    locked: {
        title: 'Cửa hàng đã bị khoá',
        text: 'Tất cả các chức năng không khả dụng. Vui lòng liên hệ quản trị viên',
        icon: icon('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>', 'text-app-on-danger'),
    },
};

class StatusPanel extends BaseComponent {
    static get observedAttributes() {
        return ['status', 'reason'];
    }

    attributeChangedCallback() {
        if (this._rendered) this.update();
    }

    render() {
        this.classList.add('flex', 'flex-1', 'flex-col', 'items-center', 'justify-center', 'gap-3', 'text-center');
        this.innerHTML = `
        <div data-part="icon" class="empty:hidden"></div>
        <h2 data-part="title"></h2>
        <p data-part="text" class="max-w-3xl text-lg! text-primary-on-tint!"></p>
        <p data-part="reason" class="text-lg! text-primary-on-tint!"></p>
        <custom-button text="Tạo cửa hàng đầu tiên" variant="create"></custom-button>`;
    }

    afterRender() {
        this.querySelector('custom-button').addEventListener('click', () =>
            this.dispatchEvent(new CustomEvent('shop-create', { bubbles: true })));
        this.update();
    }

    update() {
        const status = this.getAttribute('status');
        const state = STATES[status] ?? STATES.loading;
        const reason = this.getAttribute('reason');
        const part = name => this.querySelector(`[data-part="${name}"]`);

        part('icon').innerHTML = state.icon ?? '';
        part('title').textContent = state.title;
        part('text').textContent = status === 'error' ? reason ?? '' : state.text;
        part('reason').textContent = `Lý do: ${reason}`;
        part('reason').hidden = !reason || status === 'error';
        this.querySelector('custom-button').hidden = status !== 'none';
    }
}

customElements.define('status-panel', StatusPanel);