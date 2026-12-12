export class BaseComponent extends HTMLElement {
    connectedCallback() {
        if (!this._rendered) {
            this.render();
            this.classList.add('block');
            this.afterRender();
            this._rendered = true;
        }
    }

    render() { }
    afterRender() { }
}