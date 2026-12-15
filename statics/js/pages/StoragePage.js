import { Ingredients, Documents, Recipes, Categories, Products } from '../services/ResourceServices.js';
import { ShopPage, badge, button, chips, section, table, modal, num, money, dateTime, formModal, confirmModal, esc } from './ui.js';

const TABS = [{ id: 'ingredients', text: 'Nguyên liệu' }, { id: 'documents', text: 'Phiếu kho' }, { id: 'recipes', text: 'Công thức món' }];
const KINDS = { FRESH: 'Tươi', DRY: 'Khô' };
const TYPES = { IMPORT: 'Nhập kho', EXPORT: 'Xuất kho', WASTE: 'Hao hụt' };
const STATUS = { PENDING: ['Chờ duyệt', 'warning'], CONFIRMED: ['Đã duyệt', 'success'], CANCELLED: ['Từ chối', 'danger'] };

class StoragePage extends ShopPage {
    tab = 'ingredients';
    product = 0;

    afterRender() {
        super.afterRender();
        const find = id => this.data.items.find(i => i.id === id);
        Object.assign(this.actions, {
            tab: id => { this.tab = id; this.reload(); },
            addIngredient: () => this.editIngredient({}),
            editIngredient: id => this.editIngredient(find(id)),
            removeIngredient: id => this.run(() => Ingredients.remove(id)),
            activateIngredient: id => this.run(() => Ingredients.activate(id)),
            addDocument: () => this.addDocument(),
            viewDocument: id => this.viewDocument(find(id)),
            addLine: () => this.addLine(),
            editLine: id => this.editLine(find(id)),
            removeLine: id => this.run(() => Recipes.remove(this.data.product.recipeId, [id])),
        });
        this.addEventListener('change', e => {
            if (e.target.name === 'product') {
                this.product = Number(e.target.value);
                this.reload();
            }
        });
    }

    reset() {
        this.product = 0;
    }

    async fetch() {
        const tab = this.tab;
        const shopId = this.shop.id;
        if (tab === 'documents') {
            return { tab, items: await Documents.list(shopId), ingredients: await Ingredients.list(shopId, 'ACTIVE') };
        }
        if (tab === 'ingredients') {
            return { tab, items: await Ingredients.list(shopId) };
        }
        const categories = await Categories.list(shopId, 'ACTIVE');
        const products = (await Promise.all(categories.map(c => Products.list(c.id, 'ACTIVE')))).flat();
        const product = products.find(p => p.id === this.product) ?? products[0];
        return {
            tab, products, product,
            ingredients: await Ingredients.list(shopId, 'ACTIVE'),
            items: product?.recipeId ? await Recipes.list(product.recipeId) : [],
        };
    }

    draw(data) {
        const content = data.tab === 'ingredients' ? this.ingredientsView(data)
            : data.tab === 'documents' ? this.documentsView(data) : this.recipesView(data);
        this.innerHTML = `<div>${chips(TABS, data.tab, 'tab')}</div>${content}`;
    }

    ingredientsView({ items }) {
        return section('Nguyên liệu', 'Tồn kho chỉ thay đổi khi phiếu kho được duyệt hoặc khi thanh toán đơn.', button('+ Thêm nguyên liệu', 'addIngredient', { tone: 'primary' }))
            + table(['Nguyên liệu', 'Loại', 'Tồn kho', 'Tối thiểu', 'Trạng thái', ''], items.map(i => [
                esc(i.name), KINDS[i.type] ?? i.type, `${num(i.currentStock)} ${esc(i.unit)}`, `${num(i.minStock)} ${esc(i.unit)}`,
                i.status !== 'ACTIVE' ? badge('Đã tắt') : Number(i.currentStock) <= Number(i.minStock) ? badge('Sắp hết', 'danger') : badge('Đủ', 'success'),
                `<div class="flex justify-end gap-2">${button('Sửa', 'editIngredient', { id: i.id })}${i.status === 'ACTIVE'
                    ? button('Tắt', 'removeIngredient', { id: i.id, tone: 'danger' }) : button('Bật lại', 'activateIngredient', { id: i.id })}</div>`,
            ]), 'Chưa có nguyên liệu');
    }

    documentsView({ items }) {
        return section('Phiếu kho', 'Phiếu mới ở trạng thái chờ duyệt.', button('+ Tạo phiếu', 'addDocument', { tone: 'primary' }))
            + table(['Mã', 'Loại', 'Người tạo', 'Ngày tạo', 'Trạng thái', ''], items.map(d => [
                `#${d.id}`, TYPES[d.type] ?? d.type, esc(d.createdByName ?? ''), dateTime(d.createdAt),
                badge(...(STATUS[d.status] ?? [d.status])), button(d.status === 'PENDING' ? 'Xem và duyệt' : 'Xem', 'viewDocument', { id: d.id }),
            ]), 'Chưa có phiếu kho');
    }

    recipesView({ products, product, items }) {
        if (!products.length) {
            return `<p class="py-10 text-center">Chưa có món đang bán. Hãy thêm món ở trang ${button('Thực đơn', 'go', { id: 'menu' })}</p>`;
        }
        const select = `<label class="flex items-center gap-2 text-sm">Món <select name="product" class="w-48!">${products.map(p =>
            `<option value="${p.id}" ${p.id === product.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>`;
        if (!product.recipeId) {
            return select + '<p class="rounded-2xl bg-primary-control p-4">Máy chủ chưa trả về mã công thức (recipeId) của món. Hãy áp bản vá backend đi kèm rồi khởi động lại.</p>';
        }
        return section('Công thức món', `${money(product.price)} · định lượng cho một phần`, select + button('+ Thêm nguyên liệu', 'addLine', { tone: 'primary' }))
            + table(['Nguyên liệu', 'Định lượng', ''], items.map(i => [
                esc(i.ingredientName), `${num(i.quantity)} ${esc(i.ingredientUnit)}`,
                `<div class="flex justify-end gap-2">${button('Sửa', 'editLine', { id: i.id })}${button('Xoá', 'removeLine', { id: i.id, tone: 'danger' })}</div>`,
            ]), 'Món này chưa có công thức');
    }

    editIngredient(item) {
        this.form({
            title: item.id ? 'Sửa nguyên liệu' : 'Thêm nguyên liệu',
            fields: [
                { name: 'name', label: 'Tên nguyên liệu', value: item.name, required: true },
                { name: 'type', label: 'Loại', type: 'select', value: item.type ?? 'DRY', options: Object.entries(KINDS) },
                { name: 'unit', label: 'Đơn vị (kg, lít...)', value: item.unit, required: true },
                { name: 'minStock', label: 'Tồn kho tối thiểu', type: 'number', min: 0, step: 'any', value: item.minStock ?? 0, required: true },
                { name: 'yieldRate', label: 'Tỷ lệ thu hồi (chỉ đồ tươi, từ 0 đến 1)', type: 'number', min: 0, max: 1, step: 'any', value: item.type === 'FRESH' ? item.yieldRate : 1 },
            ],
            submit: values => {
                const body = { ...values, minStock: Number(values.minStock), yieldRate: Number(values.yieldRate || 1) };
                return item.id ? Ingredients.update(item.id, body) : Ingredients.create(this.shop.id, body);
            },
        });
    }

    addDocument() {
        const { ingredients } = this.data;
        if (!ingredients.length) {
            return modal(`<h2 class="text-xl!">Chưa có nguyên liệu</h2><p>Hãy thêm nguyên liệu trước khi tạo phiếu kho.</p><div class="flex justify-end">${button('Đóng', 'close')}</div>`);
        }
        this.form({
            title: 'Tạo phiếu kho',
            fields: [
                { name: 'type', label: 'Loại phiếu', type: 'select', options: Object.entries(TYPES) },
                { name: 'note', label: 'Ghi chú', type: 'textarea' },
            ],
            body: `<fieldset class="flex max-h-[35dvh] flex-col gap-2 overflow-y-auto"><legend class="text-sm font-bold">Số lượng (để trống nếu không có trong phiếu)</legend>${ingredients.map(i => `
                <label class="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-3 text-sm">${esc(i.name)} (${esc(i.unit)})
                    <input type="number" min="0" step="any" data-ingredient="${i.id}"></label>`).join('')}</fieldset>`,
            wide: true,
            submit: (values, form) => {
                const items = [...form.querySelectorAll('[data-ingredient]')]
                    .map(input => ({ ingredientId: Number(input.dataset.ingredient), quantity: Number(input.value) }))
                    .filter(item => item.quantity > 0);
                if (!items.length) throw new Error('Hãy nhập số lượng cho ít nhất một nguyên liệu');
                return Documents.create(this.shop.id, { ...values, items });
            },
        });
    }

    viewDocument(doc) {
        const pending = doc.status === 'PENDING';
        const element = modal(`
            <h2 class="text-xl!">Phiếu #${doc.id} · ${TYPES[doc.type] ?? esc(doc.type)}</h2>
            <p>${badge(...(STATUS[doc.status] ?? [doc.status]))} ${esc(doc.createdByName ?? '')} · ${dateTime(doc.createdAt)}</p>
            ${doc.note ? `<p>Ghi chú: ${esc(doc.note)}</p>` : ''}
            ${doc.rejectReason ? `<p class="text-app-danger!">Lý do từ chối: ${esc(doc.rejectReason)}</p>` : ''}
            ${doc.reviewedAt ? `<p>Người duyệt: ${esc(doc.reviewedBy ?? '')} · ${dateTime(doc.reviewedAt)}</p>` : ''}
            ${doc.items ? table(['Nguyên liệu', 'Số lượng'], doc.items.map(i => [esc(i.ingredientName), `${num(i.quantity)} ${esc(i.unit)}`]))
                : '<p class="rounded-2xl bg-primary-control p-3">Máy chủ chưa trả về danh sách nguyên liệu của phiếu (cần bản vá backend đi kèm).</p>'}
            <div class="flex justify-end gap-2">${button('Đóng', 'close')}${pending ? button('Từ chối', 'reject', { tone: 'danger' }) + button('Duyệt', 'approve', { tone: 'primary' }) : ''}</div>`, { wide: true });
        const finish = () => { element.close(); this.reload(); };
        element.addEventListener('click', e => {
            const act = e.target.closest('[data-act]')?.dataset.act;
            if (act === 'approve') confirmModal('Duyệt phiếu', 'Tồn kho sẽ được cập nhật ngay.', async () => {
                await Documents.approve(this.shop.id, doc.id);
                finish();
            }, 'Duyệt');
            if (act === 'reject') formModal({
                title: 'Từ chối phiếu', ok: 'Từ chối',
                fields: [{ name: 'reason', label: 'Lý do', type: 'textarea', required: true }],
                submit: async ({ reason }) => {
                    await Documents.reject(this.shop.id, doc.id, reason);
                    finish();
                },
            });
        });
    }

    addLine() {
        const { product, ingredients, items } = this.data;
        const used = new Set(items.map(i => i.ingredientName));
        const free = ingredients.filter(i => !used.has(i.name));
        this.form({
            title: `Thêm nguyên liệu · ${product.name}`,
            fields: [
                { name: 'ingredientId', label: 'Nguyên liệu', type: 'select', options: free.map(i => [i.id, `${i.name} (${i.unit})`]) },
                { name: 'quantity', label: 'Định lượng', type: 'number', min: 0, step: 'any', required: true },
            ],
            submit: ({ ingredientId, quantity }) => {
                if (!ingredientId) throw new Error('Không còn nguyên liệu để thêm. Hãy tạo thêm ở tab Nguyên liệu');
                return Recipes.create(product.recipeId, [{ ingredientId: Number(ingredientId), quantity: Number(quantity) }]);
            },
        });
    }

    editLine(line) {
        const { product } = this.data;
        this.form({
            title: line.ingredientName,
            fields: [{ name: 'quantity', label: `Định lượng (${line.ingredientUnit})`, type: 'number', min: 0, step: 'any', value: line.quantity, required: true }],
            submit: ({ quantity }) => Recipes.update(product.recipeId, [{ id: line.id, quantity: Number(quantity) }]),
        });
    }
}

customElements.define('storage-page', StoragePage);
