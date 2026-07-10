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
  cart: RecapItem[];
  onConfirm: (amountReceived: number, change: number) => void;
  onCancel: () => void;
  onRemove: (idx: number) => void;
}

export class RecapSheet {
  private el: HTMLElement;
  private items: RecapItem[] = [];

  constructor(mountPoint: HTMLElement) {
    this.el = mountPoint;
  }

  getItems() {
    return this.items;
  }

  setItems(_items: RecapItem[]) {
    this.items = _items;
  }

  onClose() {
    this.el.innerHTML = ``;
  }

  render(interfaceRender: RenderInterfaceRecap): void {
    const total = interfaceRender.cart.reduce(
      (s, i) => s + i.quantity * i.price,
      0
    );
    this.setItems(interfaceRender.cart);
    this.el.innerHTML = `
      <div class="overlay show" id="recap-overlay">
        <div class="sheet modal-recap" style="max-height:88vh;">
          <div class="sheet-handle"></div>
          <h3>Récapitulatif</h3>
          <div class="catalog-price" style="margin-bottom:10px;">Vérifiez avant de confirmer</div>
          <div class="recap-items" id="recap-items">
            ${interfaceRender.cart
              .map(
                (item, idx) => `
              <div class="recap-row">
                <span class="ic">${item.icon}</span>
                <div class="info">
                  <div class="pname">${item.name}</div>
                  <div class="qty">× ${item.quantity}</div>
                </div>
                <span class="amt">${fmt(item.quantity * item.price)}</span>
                <button class="del" data-idx="${idx}">✕</button>
              </div>
            `
              )
              .join('')}
          </div>
          <div class="recap-totals">
            <div class="sum-row"><span>Sous-total</span><span>${fmt(total)}</span></div>
            <div class="sum-row"><span>Remise</span><span style="color:var(--green);">— 0 F</span></div>
          </div>
          <div class="recap-total-box">
            <span class="lab">TOTAL</span>
            <span class="amt">${fmt(total)}</span>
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
      const change = received - total;

      changeAmountEl.textContent = fmt(Math.max(0, change));

      const insufficient = received < total;
      changeRowEl.classList.toggle('insufficient', insufficient);
      confirmBtn.disabled = insufficient || received === 0;
    };

    amountInput.addEventListener('input', updateChange);
    updateChange(); // état initial (0 reçu → confirmation bloquée)

    this.el.querySelectorAll<HTMLElement>('.del').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.idx ?? '0');
        interfaceRender.onRemove(idx);
      });
    });

    this.el.querySelector('#btn-cancel')?.addEventListener('click', () => {
      interfaceRender.onCancel();
    });

    confirmBtn.addEventListener('click', () => {
      const received = readAmountReceived();
      if (received < total) return; // sécurité supplémentaire, en plus du disabled
      const change = received - total;
      interfaceRender.onConfirm(received, change);
    });
  }
}
