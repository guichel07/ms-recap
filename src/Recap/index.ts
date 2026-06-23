import { fmt } from '../constants';

export interface RecapItem {
  icon: string;
  name: string;
  qty: number;
  price: number;
}

export interface RenderInterfaceRecap {
  cart: RecapItem[];
  onConfirm: () => void;
  onCancel: () => void;
  onRemove: (idx: number) => void;
}

export class RecapSheet {
  private el: HTMLElement;

  constructor(mountPoint: HTMLElement) {
    this.el = mountPoint;
  }

  render(interfaceRender: RenderInterfaceRecap): void {
    const total = interfaceRender.cart.reduce((s, i) => s + i.qty * i.price, 0);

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
                  <div class="qty">× ${item.qty}</div>
                </div>
                <span class="amt">${fmt(item.qty * item.price)}</span>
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

          <div class="payment-hint">Espèces · Mobile Money · Carte</div>

          <div class="sheet-actions">
            <button class="btn-cancel" id="btn-cancel">Modifier</button>
            <button class="btn-confirm" id="btn-confirm">Confirmer la vente</button>
          </div>
        </div>
      </div>
    `;

    this.el.querySelectorAll<HTMLElement>('.del').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.idx ?? '0');
        interfaceRender.onRemove(idx);
      });
    });

    this.el.querySelector('#btn-cancel')?.addEventListener('click', () => {
      interfaceRender.onCancel();
    });

    this.el.querySelector('#btn-confirm')?.addEventListener('click', () => {
      interfaceRender.onConfirm();
    });
  }
}
