import { Areas, Tables, Orders } from '../services/ResourceServices.js';
import { ShopPage, button, chips, empty, modal, money, confirmModal, formModal, esc } from './ui.js';
import { addDishes, itemTable, orderTotal } from './orderView.js';

const REFRESH = 5000;

class TablesPage extends ShopPage {
    area = 0;

    afterRender() {
        super.afterRender();
        Object.assign(this.actions, {
            area: id => { this.area = id; this.draw(this.data); },
            table: id => this.openTable(this.data.flatMap(a => a.tables).find(t => t.id === id)),
        });
    }

    reset() {
        this.area = 0;
    }

    async load(shop) {
        clearInterval(this.timer);
        await super.load(shop);
        clearInterval(this.timer);
        this.timer = setInterval(() => {
            if (!document.hidden && this.checkVisibility() && !document.querySelector('dialog[open]')) this.reload();
        }, REFRESH);
    }

    async fetch() {
        const areas = await Areas.list(this.shop.id, 'ACTIVE');
        return Promise.all(areas.map(async area => ({ ...area, tables: await Tables.list(area.id, 'ACTIVE') })));
    }

    draw(areas) {
        if (!areas.some(a => a.tables.length)) {
            return empty(this, {
                title: 'Chưa có khu vực và bàn',
                before: 'Cửa hàng hiện tại chưa có khu vực và bàn để sử dụng.',
                link: 'Cài đặt cửa hàng', go: 'shop-settings',
                after: 'để thêm khu vực và bàn',
            });
        }
        const shown = areas.filter(a => !this.area || a.id === this.area);
        const tables = areas.flatMap(a => a.tables);
        const busy = tables.filter(t => t.orderStatus === 'OCCUPIED').length;
        this.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-3">
            ${chips([{ id: 0, text: 'Tất cả' }, ...areas.map(a => ({ id: a.id, text: a.name }))], this.area, 'area')}
            <p class="w-auto!"><b>${busy}</b> đang phục vụ · <b>${tables.length - busy}</b> bàn trống</p>
        </div>` + shown.map(a => `
        <section>
            <h3 class="mb-2 uppercase">${esc(a.name)}</h3>
            <div class="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">${a.tables.map(t => {
                const on = t.orderStatus === 'OCCUPIED';
                return `<button type="button" data-act="table" data-id="${t.id}" class="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border p-3 cursor-pointer transition-transform duration-500 ease-bouncy hover:scale-105 ${on
                    ? 'border-primary-surface2 bg-primary-control' : 'border-primary-tint bg-app-white'}">
                    <b class="uppercase">${esc(t.name)}</b>
                    <span class="text-inherit!">${on ? 'Đang phục vụ' : 'Trống'}</span>
                </button>`;
            }).join('') || '<p>Chưa có bàn</p>'}</div>
        </section>`).join('');
    }

    async openTable(table) {
        const done = () => this.reload();
        if (table.orderStatus !== 'OCCUPIED') {
            return addDishes(this.shop, table, done).catch(error => this.run(() => { throw error; }));
        }
        let order;
        try {
            order = await Orders.current(table.id);
        } catch (error) {
            return this.run(() => { throw error; });
        }
        const element = modal(`
            <h2 class="text-xl!">${esc(table.name)}</h2>
            ${itemTable(order, i => button('Huỷ món', 'void', { id: i.id, tone: 'danger' }))}
            <p class="text-right">Tổng cộng: <b>${money(orderTotal(order))}</b></p>
            <div class="flex flex-wrap justify-end gap-2">
                ${button('Đóng', 'close')}${button('Chuyển bàn', 'move')}${button('Gộp bàn', 'merge')}
                ${button('Thêm món', 'more')}${button('Thanh toán', 'pay', { tone: 'primary' })}
            </div>`, { wide: true });

        const finish = () => { element.close(); done(); };
        const others = occupied => this.data.flatMap(a => a.tables.map(t => ({ ...t, label: `${a.name} · ${t.name}` })))
            .filter(t => t.id !== table.id && (t.orderStatus === 'OCCUPIED') === occupied);
        const pick = (title, list, task) => formModal({
            title,
            fields: [{ name: 'to', label: 'Bàn đích', type: 'select', required: true, options: list.map(t => [t.id, t.label]) }],
            submit: async ({ to }) => {
                if (!to) throw new Error('Không có bàn phù hợp');
                await task(Number(to));
                finish();
            },
        });

        element.addEventListener('click', e => {
            const target = e.target.closest('[data-act]');
            const act = target?.dataset.act;
            if (act === 'more') {
                element.close();
                addDishes(this.shop, table, done).catch(error => this.run(() => { throw error; }));
            }
            if (act === 'move') pick('Chuyển sang bàn trống', others(false), to => Orders.move(this.shop.id, table.id, to));
            if (act === 'merge') pick('Gộp vào bàn đang phục vụ', others(true), to => Orders.merge(this.shop.id, table.id, to));
            if (act === 'void') confirmModal('Huỷ món', 'Món sẽ được báo huỷ tới bếp.', async () => {
                await Orders.removeItems(this.shop.id, table.id, [Number(target.dataset.id)]);
                finish();
            }, 'Huỷ món');
            if (act === 'pay') confirmModal('Thanh toán', `Xác nhận đã thu ${money(orderTotal(order))} của ${table.name}?`, async () => {
                await Orders.pay(this.shop.id, order.id);
                finish();
            }, 'Đã thu tiền');
        });
    }
}

customElements.define('tables-page', TablesPage);
