import { BaseComponent } from './BaseComponent.js';
import { DashboardServices } from '../services/DashboardServices.js';
import { fillIcons } from '../utils/icon.js';
import { escapeHTML } from '../utils/format.js';

const money = value => `${value.toLocaleString('vi-VN')} đ`;
const number = value => value.toLocaleString('vi-VN', { maximumFractionDigits: 2 });

const icon = name => `<span data-icon="${name}" aria-hidden="true" class="size-8 shrink-0 text-primary-on-tint"></span>`;

const card = (key, title, side) => `
    <section data-card="${key}" class="flex flex-col gap-1 rounded-2xl border border-primary-tint bg-app-white p-4">
        <h3 class="text-sm uppercase text-primary-on-tint">${title}</h3>
        <div class="flex items-center justify-between gap-2">
            <p data-value class="min-w-0 whitespace-nowrap text-xl! font-bold! @6xl:text-2xl!">…</p>${side}
        </div>
        <p data-note>&nbsp;</p>
    </section>`;

const row = (label, value) => `
    <li class="flex items-baseline justify-between gap-3 py-1.5">
        <span class="min-w-0 text-sm!">${escapeHTML(label)}</span>
        <b class="text-right text-sm">${escapeHTML(value)}</b>
    </li>`;

class ShopOverview extends BaseComponent {
    render() {
        this.classList.add('@container', 'flex', 'flex-col', 'gap-5');
        this.innerHTML = `
        <div class="grid gap-4 @lg:grid-cols-2 @4xl:grid-cols-4">
            ${card('revenue', 'Doanh thu hôm nay', icon('money'))}
            ${card('tables', 'Bàn đang phục vụ', '<span data-ring class="size-12 shrink-0 rounded-full mask-[radial-gradient(closest-side,transparent_72%,black_74%)]"></span>')}
            ${card('products', 'Số món đang bán', icon('dish'))}
            ${card('orders', 'Đơn hàng hôm nay', icon('order'))}
        </div>
        <div class="grid items-start gap-5 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <section class="min-w-0">
                <h2 class="uppercase">Doanh thu</h2>
                <p>Doanh thu từ các đơn hàng đã thanh toán trong 14 ngày gần nhất</p>
                <div data-part="chart" class="mt-4 flex h-56 items-end gap-1 @xl:gap-2"></div>
                <p class="mt-2">Giá trị tính theo đơn đã thanh toán</p>
            </section>
            <div class="flex min-w-0 flex-col gap-3">
                <section class="overflow-hidden rounded-2xl bg-app-white">
                    <div class="bg-primary-control px-4 py-3">
                        <h3 class="uppercase">Cảnh báo nguyên liệu</h3>
                        <p data-part="stock-count" class="text-2xl! font-bold!">…</p>
                    </div>
                    <ul data-part="stock" class="max-h-48 overflow-y-auto px-4 py-2"></ul>
                </section>
                <section class="rounded-2xl bg-app-white px-4 py-3">
                    <h3 class="uppercase">Báo cáo trong ngày</h3>
                    <ul data-part="report"></ul>
                </section>
            </div>
        </div>`;
        fillIcons(this);
    }

    part(name) {
        return this.querySelector(`[data-part="${name}"]`);
    }

    card(key, value, note) {
        const element = this.querySelector(`[data-card="${key}"]`);
        element.querySelector('[data-value]').textContent = value;
        element.querySelector('[data-note]').textContent = note;
    }

    async load(shopId) {
        const request = this.request = (this.request ?? 0) + 1;
        this.reset();
        const run = async (task, show, fail) => {
            try {
                const data = await task;
                if (request === this.request) show(data);
            } catch (error) {
                console.error(error);
                if (request === this.request) fail(error.message);
            }
        };
        const failCard = key => message => this.card(key, '—', message);

        await Promise.all([
            run(DashboardServices.today(shopId), data => this.showToday(data), message => {
                failCard('revenue')(message);
                failCard('orders')(message);
                this.part('report').innerHTML = row('Không tải được báo cáo', '—');
            }),
            run(DashboardServices.tables(shopId), ({ busy, total }) => {
                this.card('tables', busy, `${total - busy} bàn còn trống`);
                this.ring(total ? busy / total : 0);
            }, failCard('tables')),
            run(DashboardServices.products(shopId), ({ count, categories }) =>
                this.card('products', count, `${categories} danh mục thực đơn`), failCard('products')),
            run(DashboardServices.revenueByDay(shopId), days => this.showChart(days),
                message => this.part('chart').innerHTML = `<p>${escapeHTML(message)}</p>`),
            run(DashboardServices.lowStock(shopId), items => this.showStock(items), message => {
                this.part('stock-count').textContent = '—';
                this.part('stock').innerHTML = row(message, '');
            }),
        ]);
    }

    reset() {
        ['revenue', 'tables', 'products', 'orders'].forEach(key => this.card(key, '…', ''));
        this.ring(0);
        this.part('stock-count').textContent = '…';
        ['chart', 'stock', 'report'].forEach(name => this.part(name).innerHTML = '');
    }

    ring(ratio) {
        this.querySelector('[data-ring]').style.background =
            `conic-gradient(var(--color-primary-surface2) ${ratio * 100}%, var(--color-app-control) 0)`;
    }

    showToday(data) {
        const orders = data.DAILY_ORDER_STATISTICS;
        this.card('revenue', money(DashboardServices.revenueOf(data.DAILY_SALES_REVENUE)), `${orders.completed} đơn đã thanh toán`);
        this.card('orders', orders.pending + orders.completed + orders.cancelled, `${orders.pending} đơn đang chờ thanh toán`);

        const attendance = data.DAILY_ATTENDANCE_STATISTICS;
        const best = data.DAILY_SELLING_PRODUCTS_RANKING[0];
        this.part('report').innerHTML = [
            row('Đơn đã huỷ', orders.cancelled),
            row('Ca làm đúng giờ', attendance.validCount),
            row('Lượt đi muộn', attendance.lateCount),
            row('Món bán chạy', best ? `${best.productName} (${best.saleQuantity})` : 'Chưa có'),
        ].join('');
    }

    showChart(days) {
        const max = Math.max(...days.map(d => d.value), 1);
        const top = Math.max(...days.slice(0, -1).map(d => d.value));
        this.part('chart').innerHTML = days.map(({ date, value }, i) => {
            const color = i === days.length - 1 ? 'sr-bar-today bg-primary-accent'
                : value > 0 && value === top ? 'bg-primary-surface2' : 'bg-app-white';
            const label = `${date.toLocaleDateString('vi-VN')}: ${money(value)}`;
            return `<div class="flex h-full min-w-0 flex-1 flex-col justify-end gap-1 text-center" title="${label}">
                <div role="img" aria-label="${label}" class="${color} rounded-t-lg" style="height:${value ? Math.max(3, value / max * 90) : 1}%"></div>
                <span class="text-[0.65rem]! @xl:text-xs!">${String(date.getDate()).padStart(2, '0')}</span>
            </div>`;
        }).join('');
    }

    showStock(items) {
        this.part('stock-count').textContent = items.length;
        this.part('stock').innerHTML = items.length
            ? items.map(i => row(i.name, `${number(i.current)} / ${number(i.min)} ${i.unit}`.trim())).join('')
            : row('Nguyên liệu đang đủ', '');
    }
}

customElements.define('shop-overview', ShopOverview);
