import { fmt } from '../constants';

export interface RecapItem {
  id: string;
  name: string;
  icon: string;
  color: string;
  category: string;
  price: number;
  quantity: number;
}

export interface RenderInterfaceRecap {
  items: RecapItem[];
  onConfirm: (items: RecapItem []) => void;
  onCancel: (items: RecapItem []) => void;
}

export class RecapSheet {
  private el: HTMLElement;
  private items: RecapItem[] = [];
  private total: number = 0;

  constructor(mountPoint: HTMLElement) {
    this.el = mountPoint;
  }

  getItems() {
    return this.items;
  }

  setItems(_items: RecapItem[]) {
    this.items = _items;
  }

  getTotal() {
    return this.total;
  }

  setTotal(_total: number) {
    this.total = _total;
  }

  onClose() {
    this.setItems([]);
    this.el.innerHTML = ``;
  }

  removeFromCartItems(idx: number): void {
    const items = this.getItems();
    items.splice(idx, 1);
    this.setItems(items);
    this.renderItems();
    this.renderRecapTotal();
    if (items.length == 0) {
      this.onClose()
    }
  }

  private renderItems() {
    this.el.querySelector('#recap-items')!.innerHTML = `
      ${this.getItems()
        .map(
          (item, idx) => `
      <div class="recap-row">
        <span class="ic">${item.icon}</span>
        <div class="info">
          <div class="pname">${item.name}</div>
          <div class="qty" style="color:var(--rust)">× ${item.quantity}</div>
        </div>
        <span class="amt">${fmt(item.price)}</span>
        <button class="del" data-idx="${idx}">✕</button>
      </div>
    `
        )
        .join('')}
    `;

    this.el.querySelectorAll<HTMLElement>('.del').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.idx ?? '0');
        this.removeFromCartItems(idx);
      });
    });
  }

  private renderRecapTotal() {
    const total = this.getItems().reduce(
      (accumulator, currentValue) => {
        const currentTotal = currentValue.price * currentValue.quantity;
        return accumulator + currentTotal;
      },
      0,
    );
    this.setTotal(total);
    this.el.querySelector("#recap-total")!.innerHTML = `${fmt(total)}`
    this.el.querySelector("#total")!.innerHTML = `${fmt(total)}`
  }



  render(interfaceRender: RenderInterfaceRecap): void {
    this.setItems(interfaceRender.items);
    this.el.innerHTML = `
      <div class="overlay show" id="recap-overlay">
        <div class="sheet modal-recap" style="max-height:88vh;">
          <div class="sheet-handle"></div>
          <h3>Récapitulatif</h3>
          <div class="catalog-price" style="margin-bottom:10px;">Vérifiez avant de confirmer</div>
          <div class="recap-items" id="recap-items"></div>
          <div class="recap-totals">
            <div class="sum-row"><span>Sous-total</span><span id="recap-total">${fmt(this.getTotal())}</span></div>
            <div class="sum-row"><span>Remise</span><span style="color:var(--green);">— 0 F</span></div>
          </div>
          <div class="recap-total-box">
            <span class="lab">TOTAL</span>
            <span class="amt" id="total">${fmt(this.getTotal())}</span>
          </div>
          <div class="price-field">
            <div style="flex:1;">
              <label>MONTANT REÇU</label>
              <input type="number" id="amount-received" min="0" step="1" placeholder="0">
            </div>
            <span class="unit">FCFA</span>
          </div>
          <div class="change-row" id="change-row">
            <span class="lab">Monnaie à rendre</span>
            <span class="amt" id="change-amount">${fmt(0)}</span>
          </div>
          <div class="payment-hint">Espèces · Mobile Money · Carte</div>
          <div class="sheet-actions">
            <button class="btn-cancel" id="btn-cancel">Modifier</button>
            <button class="btn-confirm" id="btn-confirm" disabled>Confirmer la vente</button>
          </div>
        </div>
      </div>
    `;

    const amountInput =
      this.el.querySelector<HTMLInputElement>('#amount-received')!;
    const changeAmountEl =
      this.el.querySelector<HTMLElement>('#change-amount')!;
    const changeRowEl = this.el.querySelector<HTMLElement>('#change-row')!;
    const confirmBtn =
      this.el.querySelector<HTMLButtonElement>('#btn-confirm')!;

    const readAmountReceived = (): number => {
      const val = parseFloat(amountInput.value);
      return Number.isFinite(val) ? val : 0;
    };

    const updateChange = (): void => {
      const received = readAmountReceived();
      const change = received - this.getTotal();

      changeAmountEl.textContent = fmt(Math.max(0, change));

      const insufficient = received < this.getTotal();
      changeRowEl.classList.toggle('insufficient', insufficient);
      confirmBtn.disabled = insufficient || received === 0;
    };

    amountInput.addEventListener('input', updateChange);
    updateChange();

    this.el.querySelector('#btn-cancel')?.addEventListener('click', () => {
      interfaceRender.onCancel(this.getItems());
      this.onClose();
    });

    confirmBtn.addEventListener('click', () => {
      interfaceRender.onConfirm(this.getItems());
    });

    this.renderItems();
    this.renderRecapTotal();
  }
}
